const supabase = require('../../../db');
const { STUDIO_ROLES, requireRole } = require('../../../middleware/auth');
const { getDriveService, deleteMediaAssetByDriveId } = require('../../../lib/googleDrive');

const requireStudio = requireRole(STUDIO_ROLES);

export default async function handler(req, res) {
  const auth = await requireStudio(req, res);
  if (!auth) return;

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
      await deleteMediaAssetByDriveId(decodedId);
      return res.status(200).json({ message: 'Deleted successfully from Google Drive' });
    } catch (err) {
      console.error('Gallery DELETE error:', err);
      return res.status(500).json({ error: err.message });
    }
  }

  return res.status(405).json({ message: 'Method not allowed' });
}
