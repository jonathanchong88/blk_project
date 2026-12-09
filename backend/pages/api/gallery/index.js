const supabase = require('../../../db');
const { STUDIO_ROLES, requireRole } = require('../../../middleware/auth');
const {
  getDriveService,
  uploadBufferToDrive,
  recordMediaAsset,
  listMediaAssetsByAlbum,
} = require('../../../lib/googleDrive');

export const config = {
  api: {
    bodyParser: {
      sizeLimit: '10mb',
    },
  },
};

const PAGE_SIZE = 12;
const requireStudio = requireRole(STUDIO_ROLES);

function isMissingAlbumsTable(error) {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    /gallery_albums/i.test(error.message || '')
  );
}

export default async function handler(req, res) {
  if (req.method === 'GET') {
    try {
      const page = Math.max(1, parseInt(req.query.page, 10) || 1);
      const limit = Math.max(1, parseInt(req.query.limit, 10) || PAGE_SIZE);
      const sortOrder = req.query.sort === 'asc' ? 'asc' : 'desc';
      const category = req.query.category;
      const albumId = req.query.album_id;

      let albums = [];
      const { data: albumRows, error: albumErr } = await supabase
        .from('gallery_albums')
        .select('*')
        .order('album_date', { ascending: false });

      if (albumErr && !isMissingAlbumsTable(albumErr)) {
        throw albumErr;
      }
      if (Array.isArray(albumRows)) {
        albums = albumRows;
      }

      if (category && category.toLowerCase() !== 'all') {
        albums = albums.filter(
          (a) => (a.category || '').toLowerCase() === category.toLowerCase()
        );
      }

      const selectedAlbum = albumId
        ? albums.find((a) => String(a.id) === String(albumId)) || null
        : null;

      let images = [];
      let total = 0;
      let totalPages = 1;

      const indexedAssets = selectedAlbum
        ? await listMediaAssetsByAlbum(selectedAlbum.id, { ascending: sortOrder === 'asc' })
        : null;

      if (indexedAssets && indexedAssets.length > 0) {
        total = indexedAssets.length;
        totalPages = Math.ceil(total / limit) || 1;
        const offset = (page - 1) * limit;
        const pageAssets = indexedAssets.slice(offset, offset + limit);
        images = pageAssets.map((asset) => ({
          id: asset.drive_file_id,
          name: asset.title || asset.drive_file_id,
          url: `/api/image?id=${asset.drive_file_id}`,
          createdAt: asset.created_at || null,
          size: null,
        }));
      } else {
        const targetFolderId =
          selectedAlbum?.drive_folder_id || process.env.GOOGLE_DRIVE_HOME_FOLDER_ID;
        const drive = getDriveService();

        if (drive && targetFolderId) {
          const response = await drive.files.list({
            q: `'${targetFolderId}' in parents and trashed = false`,
            fields: 'files(id, name, createdTime, size)',
            pageSize: 1000,
            orderBy: sortOrder === 'desc' ? 'createdTime desc' : 'createdTime asc',
          });

          const imageFiles = (response.data.files || []).filter(
            (f) => f.name && /\.(jpe?g|png|gif|webp|svg|bmp)$/i.test(f.name)
          );

          total = imageFiles.length;
          totalPages = Math.ceil(total / limit) || 1;
          const offset = (page - 1) * limit;
          const pageFiles = imageFiles.slice(offset, offset + limit);

          images = pageFiles.map((file) => ({
            id: file.id,
            name: file.name,
            url: `/api/image?id=${file.id}`,
            createdAt: file.createdTime || null,
            size: file.size || null,
          }));
        }
      }

      return res.status(200).json({
        albums,
        album: selectedAlbum,
        images,
        total,
        page,
        totalPages,
      });
    } catch (err) {
      console.error('Gallery GET error:', err);
      return res.status(500).json({ error: err.message });
    }
  }

  if (req.method === 'POST') {
    const auth = await requireStudio(req, res);
    if (!auth) return;

    if (req.body?.action === 'create_album') {
      const { title, category = 'Sunday', album_date, drive_folder_id, cover_url } = req.body;
      if (!title || !String(title).trim()) {
        return res.status(400).json({ message: 'Album title is required' });
      }

      try {
        let resolvedFolderId = drive_folder_id ? String(drive_folder_id).trim() : null;
        const drive = getDriveService();
        if (!resolvedFolderId && drive && process.env.GOOGLE_DRIVE_HOME_FOLDER_ID) {
          const folderRes = await drive.files.create({
            requestBody: {
              name: String(title).trim(),
              mimeType: 'application/vnd.google-apps.folder',
              parents: [process.env.GOOGLE_DRIVE_HOME_FOLDER_ID],
            },
            fields: 'id',
          });
          resolvedFolderId = folderRes.data.id;
        }

        const { data, error } = await supabase
          .from('gallery_albums')
          .insert([
            {
              title: String(title).trim(),
              category: category || 'Sunday',
              album_date: album_date || new Date().toISOString().slice(0, 10),
              drive_folder_id: resolvedFolderId,
              cover_url: cover_url || null,
              photo_count: 0,
            },
          ])
          .select()
          .single();

        if (error) {
          if (isMissingAlbumsTable(error)) {
            return res.status(400).json({
              error:
                'Missing gallery_albums table in Supabase. Run the PS-204 SQL migration first.',
            });
          }
          throw error;
        }

        return res.status(201).json(data);
      } catch (err) {
        console.error('Create album error:', err);
        return res.status(500).json({ error: err.message });
      }
    }

    const { image, filename, album_id } = req.body || {};
    if (!image || !filename) {
      return res.status(400).json({ message: 'image and filename are required' });
    }

    try {
      const matches = image.match(/^data:(.+);base64,(.+)$/);
      if (!matches || matches.length !== 3) {
        return res.status(400).json({ message: 'Invalid image data' });
      }
      const contentType = matches[1];
      const buffer = Buffer.from(matches[2], 'base64');

      const safe = filename.replace(/[^\x00-\x7F]/g, '_').replace(/\s+/g, '_');
      const filePath = `${Date.now()}_${safe}`;

      const drive = getDriveService();
      if (!drive || !process.env.GOOGLE_DRIVE_HOME_FOLDER_ID) {
        return res.status(500).json({ message: 'Google Drive is not configured.' });
      }

      let targetFolder = process.env.GOOGLE_DRIVE_HOME_FOLDER_ID;
      let albumRecord = null;
      if (album_id) {
        const { data: albumData } = await supabase
          .from('gallery_albums')
          .select('*')
          .eq('id', album_id)
          .single();
        if (albumData) {
          albumRecord = albumData;
          if (albumData.drive_folder_id) {
            targetFolder = albumData.drive_folder_id;
          }
        }
      }

      const uploaded = await uploadBufferToDrive(drive, {
        buffer,
        filename: filePath,
        contentType,
        parentFolderId: targetFolder,
      });

      const imageUrl = `/api/image?id=${uploaded.id}`;

      await recordMediaAsset({
        drive_file_id: uploaded.id,
        album_id: albumRecord?.id || album_id || null,
        mime_type: contentType,
        title: safe,
      });

      if (albumRecord) {
        await supabase
          .from('gallery_albums')
          .update({
            photo_count: (albumRecord.photo_count || 0) + 1,
            cover_url: albumRecord.cover_url || imageUrl,
          })
          .eq('id', albumRecord.id);
      }

      return res.status(200).json({
        id: uploaded.id,
        name: uploaded.id,
        url: imageUrl,
        createdAt: uploaded.createdTime || new Date().toISOString(),
      });
    } catch (err) {
      console.error('Gallery POST error:', err);
      return res.status(500).json({ error: err.message });
    }
  }

  return res.status(405).json({ message: 'Method not allowed' });
}
