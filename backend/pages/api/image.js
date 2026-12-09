const { getDriveService } = require('../../lib/googleDrive');

export default async function handler(req, res) {
  if (req.method === 'GET') {
    const { id, download, name } = req.query;
    if (!id) return res.status(400).send('File ID is required');

    const drive = getDriveService();
    if (!drive) return res.status(500).send('Google Drive not configured');

    try {
      const meta = await drive.files.get({
        fileId: id,
        fields: 'name,mimeType',
      });
      const realName = name || meta.data.name || 'file';
      const realMime = meta.data.mimeType || 'application/octet-stream';

      const result = await drive.files.get(
        { fileId: id, alt: 'media' },
        { responseType: 'stream' }
      );

      const contentType = result.headers?.['content-type'] || realMime;
      res.setHeader('Content-Type', contentType);

      if (download === '1' || download === 'true') {
        res.setHeader('Content-Disposition', `attachment; filename="${realName}"`);
      } else {
        res.setHeader('Content-Disposition', 'inline');
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        res.setHeader('ETag', `"${String(id)}"`);
      }

      return new Promise((resolve, reject) => {
        result.data
          .on('end', () => resolve())
          .on('error', (err) => {
            console.error('Stream error:', err);
            res.status(500).send('Error streaming file');
            reject(err);
          })
          .pipe(res);
      });
    } catch (err) {
      console.error('File Fetch Error:', err.message);
      return res.status(404).json({ error: 'File not found or access denied' });
    }
  }

  return res.status(405).json({ message: 'Method not allowed' });
}
