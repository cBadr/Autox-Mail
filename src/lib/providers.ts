export type ProviderPreset = {
  domain: string;
  imapHost: string;
  imapPort: number;
  imapSecure: boolean;
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
};

export const PROVIDER_PRESETS: ProviderPreset[] = [
  { domain: "windstream.net", imapHost: "imap.windstream.net", imapPort: 993, imapSecure: true, smtpHost: "smtp.windstream.net", smtpPort: 465, smtpSecure: true },
  { domain: "comcast.net", imapHost: "imap.comcast.net", imapPort: 993, imapSecure: true, smtpHost: "smtp.comcast.net", smtpPort: 587, smtpSecure: false },
  { domain: "cox.net", imapHost: "imap.cox.net", imapPort: 993, imapSecure: true, smtpHost: "smtp.cox.net", smtpPort: 465, smtpSecure: true },
  { domain: "gmail.com", imapHost: "imap.gmail.com", imapPort: 993, imapSecure: true, smtpHost: "smtp.gmail.com", smtpPort: 465, smtpSecure: true },
  { domain: "outlook.com", imapHost: "outlook.office365.com", imapPort: 993, imapSecure: true, smtpHost: "smtp.office365.com", smtpPort: 587, smtpSecure: false },
  { domain: "hotmail.com", imapHost: "outlook.office365.com", imapPort: 993, imapSecure: true, smtpHost: "smtp.office365.com", smtpPort: 587, smtpSecure: false },
  { domain: "yahoo.com", imapHost: "imap.mail.yahoo.com", imapPort: 993, imapSecure: true, smtpHost: "smtp.mail.yahoo.com", smtpPort: 465, smtpSecure: true },
  { domain: "zoho.com", imapHost: "imap.zoho.com", imapPort: 993, imapSecure: true, smtpHost: "smtp.zoho.com", smtpPort: 465, smtpSecure: true },
  { domain: "aol.com", imapHost: "imap.aol.com", imapPort: 993, imapSecure: true, smtpHost: "smtp.aol.com", smtpPort: 465, smtpSecure: true },
  { domain: "att.net", imapHost: "imap.mail.att.net", imapPort: 993, imapSecure: true, smtpHost: "smtp.mail.att.net", smtpPort: 465, smtpSecure: true },
  { domain: "verizon.net", imapHost: "incoming.verizon.net", imapPort: 993, imapSecure: true, smtpHost: "outgoing.verizon.net", smtpPort: 465, smtpSecure: true },
  { domain: "charter.net", imapHost: "mobile.charter.net", imapPort: 993, imapSecure: true, smtpHost: "mobile.charter.net", smtpPort: 587, smtpSecure: false },
  { domain: "spectrum.net", imapHost: "mobile.charter.net", imapPort: 993, imapSecure: true, smtpHost: "mobile.charter.net", smtpPort: 587, smtpSecure: false },
  { domain: "optonline.net", imapHost: "mail.optimum.net", imapPort: 993, imapSecure: true, smtpHost: "mail.optimum.net", smtpPort: 465, smtpSecure: true },
];

export function detectProvider(email: string): ProviderPreset | null {
  const domain = email.toLowerCase().split("@")[1];
  if (!domain) return null;
  return PROVIDER_PRESETS.find((p) => p.domain === domain) || null;
}
