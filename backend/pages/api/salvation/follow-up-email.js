const { Resend } = require('resend');
const db = require('../../../db');
const { authenticateToken } = require('../../../middleware/auth');

const STUDIO_ROLES = ['admin', 'editor', 'developer'];

async function getUserRole(user) {
  if (!user) return null;
  const { data, error } = await db
    .from('users')
    .select('role')
    .eq('id', user.id)
    .single();
  if (error || !data) return null;
  return data.role;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  const user = await authenticateToken(req);
  if (!user) return res.status(401).json({ message: 'Unauthorized' });

  try {
    const role = await getUserRole(user);
    if (!role || !STUDIO_ROLES.includes(role)) {
      return res.status(403).json({ message: 'Forbidden: Insufficient permissions' });
    }
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }

  const { email, name = 'Friend', card_type = 'salvation' } = req.body || {};
  const recipient = String(email || '').trim();
  if (!recipient || !recipient.includes('@')) {
    return res.status(400).json({ message: 'Valid recipient email is required' });
  }

  if (!process.env.RESEND_API_KEY) {
    return res.status(503).json({
      message: 'RESEND_API_KEY is not configured on the server',
    });
  }

  try {
    const resend = new Resend(process.env.RESEND_API_KEY);
    const fromEmail = process.env.RESEND_FROM_EMAIL || 'Power Station <noreply@powerstation.my>';
    const safeName = String(name || 'Friend').trim();
    const subject =
      card_type === 'prayer'
        ? 'We are praying with you | Power Station 活力站'
        : 'Welcome to Power Station (活力站) — Your Next Step';

    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 560px; margin: 0 auto; color: #1A1A1A;">
        <div style="background: #FE5708; color: #ffffff; padding: 18px 22px; border-radius: 12px 12px 0 0;">
          <h2 style="margin: 0; font-size: 18px;">Power Station 活力站 • LCMS Balakong</h2>
        </div>
        <div style="padding: 22px; border: 1px solid #eceef2; border-top: none; border-radius: 0 0 12px 12px;">
          <p>Hi ${safeName},</p>
          <p>Thank you for reaching out through our Connect Card! Our pastoral team is excited to walk alongside you in your next step of faith and community.</p>
          <p>亲爱的 ${safeName}，感谢您通过活力站联系我们！我们的牧养同工非常高兴能与您同行，陪伴您迈出信仰与团契的下一步。</p>
          <p style="margin-top: 20px; color: #6B7280; font-size: 13px;">Blessings,<br/>Power Station Pastoral Team</p>
        </div>
      </div>
    `;

    const { data, error } = await resend.emails.send({
      from: fromEmail,
      to: [recipient],
      subject,
      html,
    });

    if (error) {
      return res.status(502).json({ message: error.message || 'Failed to send email' });
    }

    return res.status(200).json({
      success: true,
      id: data?.id || null,
      recipient,
    });
  } catch (err) {
    console.error('CRM follow-up email error:', err);
    return res.status(500).json({ error: err.message });
  }
}
