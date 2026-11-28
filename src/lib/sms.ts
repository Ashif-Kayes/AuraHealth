/**
 * Real-time SMS Dispatcher for Bangladesh & International Telecom Networks
 * Supports: Greenweb BD, BulkSMSBD, and Twilio
 */

export interface SmsDispatchResult {
  sent: boolean;
  provider: string;
  recipient: string;
  response?: any;
  error?: string;
  note?: string;
}

export async function dispatchRealSMS(
  phoneNumber: string,
  message: string
): Promise<SmsDispatchResult> {
  const cleanPhone = phoneNumber.replace(/\D/g, '');

  // 1. Greenweb BD (Bangladesh local SMS Gateway)
  const greenwebToken = process.env.GREENWEB_SMS_TOKEN;
  if (greenwebToken) {
    try {
      const url = `https://api.greenweb.com.bd/api.php?token=${encodeURIComponent(
        greenwebToken
      )}&to=${cleanPhone}&message=${encodeURIComponent(message)}`;
      const res = await fetch(url);
      const text = await res.text();
      return {
        sent: true,
        provider: 'GreenwebBD',
        recipient: cleanPhone,
        response: text,
      };
    } catch (e: any) {
      console.error('Greenweb BD dispatch error:', e);
    }
  }

  // 2. BulkSMSBD (Bangladesh local SMS Gateway)
  const bulksmsApiKey = process.env.BULKSMSBD_API_KEY;
  if (bulksmsApiKey) {
    try {
      const senderId = process.env.BULKSMSBD_SENDER_ID || '880961761xxxx';
      const url = `https://bulksmsbd.net/api/smsapi?api_key=${encodeURIComponent(
        bulksmsApiKey
      )}&type=text&number=${cleanPhone}&senderid=${senderId}&message=${encodeURIComponent(
        message
      )}`;
      const res = await fetch(url);
      const data = await res.json();
      return {
        sent: true,
        provider: 'BulkSMSBD',
        recipient: cleanPhone,
        response: data,
      };
    } catch (e: any) {
      console.error('BulkSMSBD dispatch error:', e);
    }
  }

  // 3. Twilio SMS Gateway
  const twilioSid = process.env.TWILIO_ACCOUNT_SID;
  const twilioAuth = process.env.TWILIO_AUTH_TOKEN;
  const twilioPhone = process.env.TWILIO_PHONE_NUMBER;
  if (twilioSid && twilioAuth && twilioPhone) {
    try {
      const formattedPhone = cleanPhone.startsWith('88')
        ? `+${cleanPhone}`
        : `+88${cleanPhone}`;
      const res = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`,
        {
          method: 'POST',
          headers: {
            Authorization:
              'Basic ' +
              Buffer.from(`${twilioSid}:${twilioAuth}`).toString('base64'),
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: new URLSearchParams({
            To: formattedPhone,
            From: twilioPhone,
            Body: message,
          }),
        }
      );
      const data = await res.json();
      return {
        sent: true,
        provider: 'Twilio',
        recipient: formattedPhone,
        response: data,
      };
    } catch (e: any) {
      console.error('Twilio dispatch error:', e);
    }
  }

  // Fallback when no commercial gateway credentials exist in environment
  return {
    sent: false,
    provider: 'DEVICE_DIRECT_LINK',
    recipient: cleanPhone,
    note: 'No paid SMS Gateway API key configured in .env. Falling back to device native SMS & WhatsApp direct dispatch links.',
  };
}
