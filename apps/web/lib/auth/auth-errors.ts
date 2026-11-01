interface AuthErrorLike {
  code?: string;
  message?: string;
  status?: number;
}

const MESSAGES: Record<string, string> = {
  USER_ALREADY_EXISTS: "Bu e-posta adresiyle zaten bir hesap var. Giriş yapmayı dene.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "Bu e-posta adresiyle zaten bir hesap var. Giriş yapmayı dene.",
  USERNAME_IS_ALREADY_TAKEN: "Bu kullanıcı adı alınmış. Başka bir tane dene.",
  USERNAME_IS_ALREADY_TAKEN_PLEASE_TRY_ANOTHER: "Bu kullanıcı adı alınmış. Başka bir tane dene.",
  INVALID_USERNAME: "Bu kullanıcı adı geçerli değil.",
  INVALID_EMAIL_OR_PASSWORD: "E-posta veya şifre hatalı.",
  INVALID_USERNAME_OR_PASSWORD: "Kullanıcı adı veya şifre hatalı.",
  EMAIL_NOT_VERIFIED: "E-posta adresin henüz doğrulanmamış. Gelen kutundaki bağlantıya tıkla.",
  PASSWORD_COMPROMISED: "Bu şifre veri sızıntılarında görülmüş. Başka bir şifre seç.",
  PASSWORD_TOO_SHORT: "Şifre çok kısa.",
  PASSWORD_TOO_LONG: "Şifre çok uzun.",
  INVALID_TOKEN: "Bu bağlantı geçersiz ya da süresi dolmuş. Yeni bir bağlantı iste.",
};

/** Better Auth hatasını kullanıcıya gösterilecek Türkçe, yönlendirici bir cümleye çevirir. */
export function describeAuthError(error: AuthErrorLike | null | undefined): string {
  if (!error) return "Bir şeyler ters gitti. Lütfen tekrar dene.";
  if (error.code && MESSAGES[error.code]) return MESSAGES[error.code] as string;
  if (error.status === 429) return "Çok fazla deneme yaptın. Biraz bekleyip tekrar dene.";
  if (error.status === 403) return "Bu işlem için izin yok.";
  // Sunucudaki kendi (Türkçe) hata mesajlarımız (ör. 13 yaş sınırı) olduğu gibi gösterilir.
  if (error.message && /[çğıöşüÇĞİÖŞÜ]/.test(error.message)) return error.message;
  return "Bir şeyler ters gitti. Lütfen tekrar dene.";
}

export function isEmailNotVerified(error: AuthErrorLike | null | undefined): boolean {
  return error?.code === "EMAIL_NOT_VERIFIED" || error?.status === 403;
}
