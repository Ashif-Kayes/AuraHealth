import nodemailer, { Transporter } from 'nodemailer';
import dns from 'dns';

/**
 * Validates whether an email has a valid syntax and its domain possesses active DNS MX records.
 * Rejects bogus, fake, or non-existent domains (e.g. @fake123.com, @nonexistent.xyz).
 */
export async function validateEmailDomain(email: string): Promise<{ valid: boolean; reason?: string }> {
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  if (!email || !emailRegex.test(email.trim())) {
    return { valid: false, reason: 'ইমেইল ফরম্যাট সঠিক নয়। অনুগ্রহ করে একটি সঠিক ইমেইল এড্রেস লিখুন (যেমন: name@gmail.com)।' };
  }

  const parts = email.trim().split('@');
  const domain = parts[1]?.toLowerCase().trim();
  if (!domain || !domain.includes('.')) {
    return { valid: false, reason: 'ইমেইল ডোমেন সঠিক নয়।' };
  }

  // Instant allowlist for standard global email providers (avoids slow DNS round-trips)
  const TRUSTED_DOMAINS = new Set([
    'gmail.com',
    'googlemail.com',
    'yahoo.com',
    'outlook.com',
    'hotmail.com',
    'live.com',
    'icloud.com',
    'proton.me',
    'protonmail.com',
    'aurahealth.com',
  ]);
  if (TRUSTED_DOMAINS.has(domain)) {
    return { valid: true };
  }

  try {
    const mxRecords = await Promise.race([
      dns.promises.resolveMx(domain),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 2000)),
    ]);
    if (mxRecords === null) {
      // Timeout fallback: don't block sign-up if local DNS is slow
      return { valid: true };
    }
    if (!mxRecords || mxRecords.length === 0) {
      return {
        valid: false,
        reason: `ডোমেনটি (@${domain}) কোনো সক্রিয় ইমেইল সার্ভার খুঁজে পায়নি। অনুগ্রহ করে একটি আসল ও সক্রিয় ইমেইল এড্রেস প্রদান করুন (যেমন: gmail.com)।`,
      };
    }

    // Filter out RFC 7505 Null MX records (exchange === '' or '.')
    const validMx = mxRecords.filter(
      (r) => r.exchange && r.exchange.trim().length > 0 && r.exchange.trim() !== '.'
    );

    if (validMx.length === 0) {
      return {
        valid: false,
        reason: `ডোমেনটি (@${domain}) কোনো সক্রিয় ইনবক্স সমর্থন করে না। অনুগ্রহ করে একটি গ্রহণযোগ্য ইমেইল এড্রেস প্রদান করুন (যেমন: gmail.com)।`,
      };
    }

    return { valid: true };
  } catch (err: any) {
    if (err.code === 'ENOTFOUND' || err.code === 'ENODATA' || err.code === 'SERVFAIL') {
      return {
        valid: false,
        reason: `ডোমেনটি (@${domain}) ইন্টারনেটে বিদ্যমান নয়। অনুগ্রহ করে একটি সক্রিয় ইমেইল এড্রেস ব্যবহার করুন (যেমন: yourname@gmail.com)।`,
      };
    }
    // In case of local DNS network timeout or transient network glitch
    return { valid: true };
  }
}

/**
 * Sends a real 6-digit verification email to the user's actual email inbox.
 */
export async function sendVerificationEmail(email: string, code: string, role: string = 'PATIENT') {
  const cleanEmail = email.toLowerCase().trim();

  const isPlaceholder = (val?: string) =>
    !val ||
    val.includes('your-email') ||
    val.includes('your-16-char') ||
    val.includes('your-smtp') ||
    val.includes('example.com') ||
    val.trim().length === 0;

  const rawGmailUser = process.env.GMAIL_USER?.trim();
  const rawGmailPass = process.env.GMAIL_APP_PASSWORD?.trim();
  const gmailUser = isPlaceholder(rawGmailUser) ? undefined : rawGmailUser;
  const gmailPass = isPlaceholder(rawGmailPass) ? undefined : rawGmailPass?.replace(/\s+/g, '');

  const rawSmtpHost = process.env.SMTP_HOST?.trim();
  const smtpHost = isPlaceholder(rawSmtpHost) ? undefined : rawSmtpHost;
  const smtpPort = process.env.SMTP_PORT ? parseInt(process.env.SMTP_PORT, 10) : 587;
  const rawSmtpUser = process.env.SMTP_USER?.trim();
  const smtpUser = isPlaceholder(rawSmtpUser) ? undefined : rawSmtpUser;
  const rawSmtpPass = process.env.SMTP_PASS?.trim();
  const smtpPass = isPlaceholder(rawSmtpPass) ? undefined : rawSmtpPass;

  let transporter: Transporter | null = null;

  if (gmailUser && gmailPass) {
    transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: gmailUser,
        pass: gmailPass,
      },
    });
  } else if (smtpHost && smtpUser && smtpPass) {
    transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpPort === 465,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
    });
  }

  const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>AuraHealth Verification Code</title>
    </head>
    <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #071733; margin: 0; padding: 24px; color: #f8fafc;">
      <div style="max-width: 540px; margin: 0 auto; background-color: #0d1e3a; border: 1px solid #1e3a5f; border-radius: 20px; overflow: hidden; box-shadow: 0 20px 40px rgba(0,0,0,0.4);">
        <!-- Header -->
        <div style="background: linear-gradient(135deg, #0d9488, #06b6d4); padding: 28px 24px; text-align: center;">
          <h1 style="color: #ffffff; font-size: 24px; font-weight: 900; margin: 0; letter-spacing: -0.5px;">AuraHealth</h1>
          <p style="color: #e0f2fe; font-size: 13px; margin: 6px 0 0; font-weight: 500;">Aesthetic Personal Health Intelligence & Telemedicine Suite</p>
        </div>

        <!-- Body -->
        <div style="padding: 32px 28px; text-align: left;">
          <h2 style="color: #ffffff; font-size: 18px; font-weight: 700; margin-top: 0;">অ্যাকাউন্ট ভেরিফিকেশন কোড</h2>
          <p style="color: #cbd5e1; font-size: 14px; line-height: 1.6; margin-bottom: 24px;">
            AuraHealth প্ল্যাটফর্মে <strong>${role === 'DOCTOR' ? 'ডাক্তার (Physician)' : 'রোগী (Patient)'}</strong> হিসেবে রেজিস্ট্রেশন সম্পন্ন করার জন্য আপনার ৬-সংখ্যার ভেরিফিকেশন কোডটি নিচে দেওয়া হলো:
          </p>

          <!-- OTP Box -->
          <div style="background-color: #071426; border: 2px dashed #06b6d4; border-radius: 16px; padding: 22px; text-align: center; margin: 28px 0;">
            <span style="font-size: 36px; font-weight: 900; letter-spacing: 12px; color: #2dd4bf; font-family: monospace;">
              ${code}
            </span>
            <span style="display: block; color: #94a3b8; font-size: 12px; margin-top: 10px;">(এই কোডটির মেয়াদ ১০ মিনিট)</span>
          </div>

          <p style="color: #94a3b8; font-size: 13px; line-height: 1.5;">
            নিরাপত্তা সতর্কতা: অনুগ্রহ করে এই কোডটি অন্য কারো সাথে শেয়ার করবেন না। আপনি যদি এই অনুরোধ না করে থাকেন, তবে এই ইমেইলটি নিরাপদে এড়িয়ে চলুন।
          </p>
        </div>

        <!-- Footer -->
        <div style="background-color: #061122; padding: 18px 24px; border-top: 1px solid #1e3a5f; text-align: center; font-size: 11px; color: #64748b;">
          © ${new Date().getFullYear()} AuraHealth Digital Clinic Grid. All rights reserved.<br>
          Emergency Telemedicine Helpline: +880 9610-AURA (2872)
        </div>
      </div>
    </body>
    </html>
  `;

  if (transporter) {
    try {
      const fromAddress = gmailUser || process.env.SMTP_FROM || '"AuraHealth Security" <security@aurahealth.internal>';
      await transporter.sendMail({
        from: fromAddress,
        to: cleanEmail,
        subject: `${code} - আপনার AuraHealth ভেরিফিকেশন কোড`,
        html: htmlContent,
      });
      console.log(`\n✅ [REAL EMAIL SENT] Verification code ${code} successfully delivered to ${cleanEmail}\n`);
      return { delivered: true };
    } catch (sendErr: any) {
      console.error(`\n❌ [SMTP Error sending to ${cleanEmail}]:`, sendErr.message);
      return { delivered: false, error: sendErr.message };
    }
  } else {
    // If SMTP credentials not configured yet in environment, log in terminal for developer/testing
    console.log('\n======================================================================');
    console.log(`📧 [AURAHEALTH EMAIL DISPATCH - PENDING SMTP IN .env.local]`);
    console.log(`   To Inbox: ${cleanEmail} (${role})`);
    console.log(`   Subject: ${code} - আপনার AuraHealth ভেরিফিকেশন কোড`);
    console.log(`   Verification Code: >>> ${code} <<<`);
    console.log(`   Valid For: 10 minutes`);
    console.log(`   (Note: Real delivery to Gmail inbox requires GMAIL_USER & GMAIL_APP_PASSWORD in .env.local)`);
    console.log('======================================================================\n');
    return { delivered: false, requiresSmtp: true };
  }
}
