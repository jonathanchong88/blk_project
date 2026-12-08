const supabase = require('../../../db');
const { authenticateToken } = require('../../../middleware/auth');
const { google } = require('googleapis');

const STUDIO_ROLES = ['admin', 'editor', 'developer'];

async function isStudioUser(user) {
  if (!user) return false;
  const { data, error } = await supabase
    .from('users')
    .select('role')
    .eq('id', user.id)
    .single();
  if (error || !data) return false;
  return STUDIO_ROLES.includes(data.role);
}

const getDriveService = () => {
  try {
    if (
      process.env.GOOGLE_CLIENT_ID &&
      process.env.GOOGLE_CLIENT_SECRET &&
      process.env.GOOGLE_REFRESH_TOKEN
    ) {
      const auth = new google.auth.OAuth2(
        process.env.GOOGLE_CLIENT_ID,
        process.env.GOOGLE_CLIENT_SECRET
      );
      auth.setCredentials({ refresh_token: process.env.GOOGLE_REFRESH_TOKEN });
      return google.drive({ version: 'v3', auth });
    } else if (process.env.GOOGLE_CLIENT_EMAIL && process.env.GOOGLE_PRIVATE_KEY) {
      const auth = new google.auth.GoogleAuth({
        credentials: {
          client_email: process.env.GOOGLE_CLIENT_EMAIL,
          private_key: process.env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, '\n'),
        },
        scopes: ['https://www.googleapis.com/auth/drive'],
      });
      return google.drive({ version: 'v3', auth });
    }
    return null;
  } catch (err) {
    console.error('Failed to init Drive Auth:', err);
    return null;
  }
};

export default async function handler(req, res) {
  const user = await authenticateToken(req);
  if (!user) return res.status(401).json({ message: 'Unauthorized' });

  const allowed = await isStudioUser(user);
  if (!allowed) {
    return res.status(403).json({ message: 'Forbidden: Insufficient permissions' });
  }

  const { id, type } = req.query;
  const decodedId = decodeURIComponent(id);

  if (req.method === 'DELETE') {
    try {
      if (type === 'album') {
        const { error } = await supabase
          .from('gallery_albums')
          .delete()
          .eq('id', decodedId);
        if (error) throw error;
        return res.status(200).json({ message: 'Album deleted successfully' });
      }

      const drive = getDriveService();
      if (!drive) {
        return res.status(500).json({ message: 'Google Drive is not configured.' });
      }

      await drive.files.delete({ fileId: decodedId });
      return res.status(200).json({ message: 'Deleted successfully from Google Drive' });
    } catch (err) {
      console.error('Gallery DELETE error:', err);
      return res.status(500).json({ error: err.message });
    }
  }

  return res.status(405).json({ message: 'Method not allowed' });
}
