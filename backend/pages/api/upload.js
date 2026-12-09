const { authenticateToken } = require('../../middleware/auth');
const {
  getDriveService,
  resolveTargetFolder,
  uploadBufferToDrive,
  recordMediaAsset,
} = require('../../lib/googleDrive');

export const config = {
  api: {
    bodyParser: {
      sizeLimit: '25mb', // Support PDFs, images and documents
    },
  },
};

export default async function handler(req, res) {
  const user = await authenticateToken(req);
  if (!user) return res.status(401).json({ message: 'Unauthorized' });

  const drive = getDriveService();

  if (req.method === 'GET') {
    try {
      if (!drive || !process.env.GOOGLE_DRIVE_FOLDER_ID) {
        return res.status(500).json({ message: 'Google Drive is not configured.' });
      }

      const response = await drive.files.list({
        q: `'${process.env.GOOGLE_DRIVE_FOLDER_ID}' in parents and trashed = false`,
        fields: 'files(id, name)',
        pageSize: 100,
        orderBy: 'createdTime desc',
      });
      const images = (response.data.files || []).map((file) => ({
        name: file.name,
        url: `/api/image?id=${file.id}`,
      }));
      return res.status(200).json(images);
    } catch (err) {
      console.error('List Images Error:', err);
      return res.status(500).json({ error: err.message });
    }
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  const { filename, folder, songTitle, newsTitle } = req.body;
  const fileData = req.body.file || req.body.image;
  if (!fileData || !filename) {
    return res.status(400).json({ message: 'File data and filename required' });
  }

  try {
    const matches = fileData.match(/^data:(.+);base64,(.+)$/);
    if (!matches || matches.length !== 3) {
      return res.status(400).json({ message: 'Invalid file data format' });
    }
    const contentType = matches[1];
    const base64Data = matches[2];
    const buffer = Buffer.from(base64Data, 'base64');
    const sanitizedFilename = filename.replace(/[^\x00-\x7F]/g, '_');

    if (!drive || !process.env.GOOGLE_DRIVE_FOLDER_ID) {
      return res.status(500).json({ message: 'Google Drive is not configured.' });
    }

    let targetFolder;
    try {
      targetFolder = await resolveTargetFolder(drive, { folder, songTitle, newsTitle });
    } catch (folderErr) {
      return res.status(500).json({ message: folderErr.message });
    }

    const uploaded = await uploadBufferToDrive(drive, {
      buffer,
      filename: `${Date.now()}_${sanitizedFilename}`,
      contentType,
      parentFolderId: targetFolder,
    });

    const driveId = uploaded.id;
    await recordMediaAsset({
      drive_file_id: driveId,
      mime_type: contentType,
      title: sanitizedFilename,
    });

    const encodedType = encodeURIComponent(contentType);
    const isDocument = !contentType.startsWith('image/');
    const publicUrl = isDocument
      ? `/api/image?id=${driveId}&download=1&name=${encodeURIComponent(sanitizedFilename)}&type=${encodedType}`
      : `/api/image?id=${driveId}&type=${encodedType}`;

    return res.status(200).json({
      driveId,
      url: publicUrl,
      name: sanitizedFilename,
      contentType,
      isDocument,
    });
  } catch (err) {
    console.error('Upload API Error:', err);
    return res.status(500).json({ error: err.message });
  }
}
