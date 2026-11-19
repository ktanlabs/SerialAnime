/**
 * Cihaz içi görüntü motoru (WebGL2).
 *
 * Video karesi her yenilendiğinde GPU'ya yüklenir ve ekrana iki aşamalı bir shader ile çizilir:
 *  1. **Keskinleştirme / yükseltme**: 8 komşu örneklemesinden bulanık bir taban çıkarılıp merkez
 *     kareden düşülür (unsharp mask). Kenarlar belirginleşir; ölçeklenmiş görüntüde oluşan
 *     yumuşamayı geri alır. GPU'da yapıldığı için CPU kullanmaz.
 *  2. **Akıcılaştırma (60 fps)**: ekran 60 Hz'de çizilir; önceki kare ile geçerli kare, hareket
 *     farkına göre harmanlanır. Statik alanlarda titreme kaybolur, hareketli alanlarda hayalet
 *     görüntü oluşmaması için harman ağırlığı piksel farkıyla azaltılır.
 *
 * Sınırlar: gerçek optik akış tabanlı kare üretimi değildir (donanım/ısı sınırı); kaynak kare
 * hızı ne olursa olsun ekran 60 Hz'de akıcı çizilir. WebGL2 yoksa motor sessizce devre dışı kalır
 * ve oynatıcı normal videoyu gösterir.
 */

import { UPSCALE_PROFILE_SETTINGS, type UpscaleProfile } from "@serialanime/shared";

/** Motorun iç modu. Kullanıcıya gösterilen adlar SerialUpscale profilleridir (bkz. `upscale.ts`). */
export type EnhanceMode = "off" | "sharp" | "smooth";

const VERTEX_SOURCE = `#version 300 es
precision highp float;
in vec2 aPosition;
out vec2 vUv;
void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}`;

const FRAGMENT_SOURCE = `#version 300 es
precision highp float;

uniform sampler2D uCurrent;
uniform sampler2D uPrevious;
uniform vec2 uTexel;
uniform float uSharp;
uniform float uBlend;

in vec2 vUv;
out vec4 outColor;

float luma(vec3 color) {
  return dot(color, vec3(0.2126, 0.7152, 0.0722));
}

vec3 sampleAt(vec2 uv) {
  return texture(uCurrent, uv).rgb;
}

void main() {
  vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
  vec3 center = sampleAt(uv);

  // 8 komşu: 4 kenar + 4 köşegen.
  vec3 edges = sampleAt(uv + vec2(uTexel.x, 0.0)) + sampleAt(uv - vec2(uTexel.x, 0.0))
             + sampleAt(uv + vec2(0.0, uTexel.y)) + sampleAt(uv - vec2(0.0, uTexel.y));
  vec3 corners = sampleAt(uv + uTexel) + sampleAt(uv - uTexel)
               + sampleAt(uv + vec2(uTexel.x, -uTexel.y)) + sampleAt(uv - vec2(uTexel.x, uTexel.y));
  vec3 blur = (edges + corners * 0.5) / 6.0;

  vec3 sharpened = clamp(center + (center - blur) * uSharp * 2.0, 0.0, 1.0);

  if (uBlend > 0.0) {
    vec3 previous = texture(uPrevious, uv).rgb;
    // Hareketli piksellerde harman azalır: hayalet görüntü yerine net hareket.
    float diff = abs(luma(sharpened) - luma(previous));
    float weight = uBlend * (1.0 - smoothstep(0.015, 0.12, diff));
    sharpened = mix(sharpened, previous, weight);
  }

  outColor = vec4(sharpened, 1.0);
}`;

function compile(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export class SerialUpscale {
  private gl: WebGL2RenderingContext | null = null;
  private program: WebGLProgram | null = null;
  private buffer: WebGLBuffer | null = null;
  private textures: WebGLTexture[] = [];
  private uniforms: Record<string, WebGLUniformLocation | null> = {};
  private current = 0;
  private lastMediaTime = -1;
  private frames = 0;
  private raf = 0;
  private mode: EnhanceMode = "off";
  private sharp = 0.6;
  private blend = 0;
  private disposed = false;
  private supported = true;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly video: HTMLVideoElement,
  ) {}

  /** Motor bu tarayıcıda kurulabildi mi? WebGL2 yoksa false. */
  get isSupported(): boolean {
    return this.supported;
  }

  /**
   * SerialUpscale profilini uygular. `false` dönerse çağıran normal videoyu göstermeye devam
   * etmeli (WebGL2 yok ya da shader derlenemedi).
   */
  setProfile(profile: UpscaleProfile): boolean {
    const settings = UPSCALE_PROFILE_SETTINGS[profile];
    this.sharp = settings.sharp;
    this.blend = settings.blend;
    if (!settings.enabled) return this.apply("off");
    return this.apply(settings.blend > 0 ? "smooth" : "sharp");
  }

  /** Eski sözleşme: doğrudan mod vererek. Geçiş döneminde korunur. */
  setMode(mode: EnhanceMode): boolean {
    this.sharp = mode === "smooth" ? 0.45 : 0.6;
    this.blend = mode === "smooth" ? 0.4 : 0;
    return this.apply(mode);
  }

  private apply(mode: EnhanceMode): boolean {
    this.mode = mode;
    if (this.disposed) return false;
    if (mode === "off") {
      this.cancel();
      this.clear();
      return true;
    }
    if (!this.init()) {
      this.supported = false;
      return false;
    }
    this.start();
    return true;
  }

  dispose(): void {
    this.disposed = true;
    this.cancel();
    const gl = this.gl;
    if (gl) {
      if (this.program) gl.deleteProgram(this.program);
      if (this.buffer) gl.deleteBuffer(this.buffer);
      for (const texture of this.textures) gl.deleteTexture(texture);
      this.clear();
    }
    this.gl = null;
    this.program = null;
    this.buffer = null;
    this.textures = [];
  }

  private init(): boolean {
    if (this.gl) return !this.disposed;
    const gl = this.canvas.getContext("webgl2", {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      desynchronized: true,
      powerPreference: "high-performance",
    });
    if (!gl) {
      this.supported = false;
      return false;
    }

    const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX_SOURCE);
    const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SOURCE);
    if (!vertex || !fragment) {
      this.supported = false;
      return false;
    }

    const program = gl.createProgram();
    if (!program) return false;
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      this.supported = false;
      return false;
    }

    const buffer = gl.createBuffer();
    if (!buffer) return false;
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, "aPosition");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

    const textures: WebGLTexture[] = [];
    for (let index = 0; index < 2; index += 1) {
      const texture = gl.createTexture();
      if (!texture) return false;
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
      textures.push(texture);
    }

    this.gl = gl;
    this.program = program;
    this.buffer = buffer;
    this.textures = textures;
    this.uniforms = {
      current: gl.getUniformLocation(program, "uCurrent"),
      previous: gl.getUniformLocation(program, "uPrevious"),
      texel: gl.getUniformLocation(program, "uTexel"),
      sharp: gl.getUniformLocation(program, "uSharp"),
      blend: gl.getUniformLocation(program, "uBlend"),
    };
    return true;
  }

  private start(): void {
    if (this.raf) return;
    this.raf = requestAnimationFrame(this.loop);
  }

  private cancel(): void {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  private clear(): void {
    const gl = this.gl;
    if (!gl) return;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }

  private upload(texture: WebGLTexture): void {
    const gl = this.gl;
    if (!gl) return;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    try {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.video);
    } catch {
      // Video karesi henüz hazır değilse bu kare atlanır.
    }
  }

  private readonly loop = (): void => {
    if (this.disposed || this.mode === "off") {
      this.raf = 0;
      return;
    }
    this.raf = requestAnimationFrame(this.loop);

    const gl = this.gl;
    const video = this.video;
    if (!gl || !video || video.readyState < 2 || video.videoWidth === 0) return;

    // Çizim yüzeyi: görünen alan × cihaz piksel oranı, 1080p ile sınırlı (TV'de ısınmasın).
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    const width = Math.min(Math.round(this.canvas.clientWidth * ratio), 1920);
    const height = Math.min(Math.round(this.canvas.clientHeight * ratio), 1080);
    if (width < 2 || height < 2) return;
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }

    if (video.currentTime !== this.lastMediaTime) {
      this.current = this.current === 0 ? 1 : 0;
      this.upload(this.textures[this.current]!);
      this.lastMediaTime = video.currentTime;
      this.frames += 1;
    }

    gl.viewport(0, 0, width, height);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);

    // Video oranını koru: mektup kutusu (letterbox) siyah kalır.
    const videoAspect = video.videoWidth / video.videoHeight;
    const canvasAspect = width / height;
    let drawWidth = width;
    let drawHeight = height;
    let offsetX = 0;
    let offsetY = 0;
    if (canvasAspect > videoAspect) {
      drawWidth = Math.round(height * videoAspect);
      offsetX = Math.round((width - drawWidth) / 2);
    } else {
      drawHeight = Math.round(width / videoAspect);
      offsetY = Math.round((height - drawHeight) / 2);
    }
    gl.viewport(offsetX, offsetY, drawWidth, drawHeight);

    gl.useProgram(this.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.textures[this.current]!);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.textures[this.current === 0 ? 1 : 0]!);
    gl.uniform1i(this.uniforms.current ?? null, 0);
    gl.uniform1i(this.uniforms.previous ?? null, 1);
    gl.uniform2f(this.uniforms.texel ?? null, 1 / video.videoWidth, 1 / video.videoHeight);
    gl.uniform1f(this.uniforms.sharp ?? null, this.sharp);
    gl.uniform1f(this.uniforms.blend ?? null, this.blend > 0 && this.frames > 1 ? this.blend : 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
}

/** Eski ad — geçiş döneminde içe aktarmaları bozmamak için korunur. */
export { SerialUpscale as VideoEnhancer };
