const supabase = require('../../../db');
const { authenticateToken } = require('../../../middleware/auth');
const { google } = require('googleapis');
const stream = require('stream');

export const config = {
  api: {
    bodyParser: {
      sizeLimit: '10mb',
    },
  },
};

const PAGE_SIZE = 12;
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

function isMissingAlbumsTable(error) {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    /gallery_albums/i.test(error.message || '')
  );
}

export default async function handler(req, res) {
  // ──────────────────────────────────────────────
  // GET /api/gallery – list albums & Drive images
  // ──────────────────────────────────────────────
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

      const targetFolderId =
        selectedAlbum?.drive_folder_id || process.env.GOOGLE_DRIVE_HOME_FOLDER_ID;
      const drive = getDriveService();

      let images = [];
      let total = 0;
      let totalPages = 1;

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

  // ──────────────────────────────────────────────
  // POST /api/gallery – create album or upload photo
  // ──────────────────────────────────────────────
  if (req.method === 'POST') {
    const user = await authenticateToken(req);
    if (!user) return res.status(401).json({ message: 'Unauthorized' });

    const allowed = await isStudioUser(user);
    if (!allowed) {
      return res.status(403).json({ message: 'Forbidden: Insufficient permissions' });
    }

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

      const bufferStream = new stream.PassThrough();
      bufferStream.end(buffer);

      const uploadedFile = await drive.files.create({
        requestBody: { name: filePath, parents: [targetFolder] },
        media: { mimeType: contentType, body: bufferStream },
        fields: 'id, createdTime',
      });

      await drive.permissions.create({
        fileId: uploadedFile.data.id,
        requestBody: { role: 'reader', type: 'anyone' },
      });

      const imageUrl = `/api/image?id=${uploadedFile.data.id}`;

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
        id: uploadedFile.data.id,
        name: uploadedFile.data.id,
        url: imageUrl,
        createdAt: uploadedFile.data.createdTime || new Date().toISOString(),
      });
    } catch (err) {
      console.error('Gallery POST error:', err);
      return res.status(500).json({ error: err.message });
    }
  }

  return res.status(405).json({ message: 'Method not allowed' });
}
