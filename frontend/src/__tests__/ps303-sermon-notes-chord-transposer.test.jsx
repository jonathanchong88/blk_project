import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import i18n from '../i18n';
import TeachingHub from '../components/TeachingHub';
import SongDetail from '../components/SongDetail';
import { transposeChord, transposeLyrics, formatKeyOffset } from '../utils/chordTransposer';

const sampleTeachings = [
  {
    id: 1,
    title: 'Walking in Faith',
    speaker: 'Ps. Daniel',
    youtube_url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    notes: 'Trust in the Lord with all your heart.',
  },
  {
    id: 2,
    title: 'Grace Upon Grace',
    speaker: 'Ps. Grace',
    youtube_url: '',
    notes: 'For by grace you have been saved.',
  },
];

const sampleSong = {
  id: 42,
  title: 'Amazing Grace',
  author: 'John Newton',
  locale: 'en',
  lyrics: '[C]Amazing [G/B]grace how [Am7]sweet the [F]sound',
  music_sheet_files: [],
};

describe('PS-303: Interactive Sermon Notes, Bookmarks & Worship Chord Transposer', () => {
  beforeEach(async () => {
    localStorage.clear();
    await i18n.changeLanguage('en');
    vi.restoreAllMocks();
  });

  it('transposes major, minor, 7th, and slash chords accurately across 12 semitones', () => {
    expect(transposeChord('C', 2)).toBe('D');
    expect(transposeChord('G/B', 2)).toBe('A/C#');
    expect(transposeChord('Am7', -1)).toBe('G#m7');
    expect(transposeChord('Bb', 1)).toBe('B');
    expect(transposeChord('C', 12)).toBe('C');

    const out = transposeLyrics('[C]Amazing [G/B]grace [Am7]', 2);
    expect(out).toBe('[D]Amazing [A/C#]grace [Bm7]');
    expect(formatKeyOffset(2)).toBe('+2');
    expect(formatKeyOffset(-1)).toBe('-1');
    expect(formatKeyOffset(0)).toBe('0');
  });

  it('supports bookmarking, Saved filtering, and auto-saved personal sermon notes in TeachingHub', async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined);

    global.fetch = vi.fn((url) => {
      if (url.includes('/api/teachings')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve(sampleTeachings) });
      }
      return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
    });

    render(
      <MemoryRouter initialEntries={['/teaching']}>
        <TeachingHub token={null} BASE_URL="" />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getAllByText(/Walking in Faith/).length).toBeGreaterThanOrEqual(1);
    });

    // Write personal sermon note -> auto-saved to localStorage
    const textarea = screen.getByLabelText('My Sermon Notes');
    await user.type(textarea, 'Key verse: Prov 3:5');
    expect(localStorage.getItem('ps_sermon_notes_1')).toBe('Key verse: Prov 3:5');
    expect(screen.getByText('Saved locally')).toBeInTheDocument();

    // Copy notes
    await user.click(screen.getByRole('button', { name: /Copy Notes/i }));
    expect(writeText).toHaveBeenCalledWith('Key verse: Prov 3:5');

    // Bookmark first teaching & filter to Saved
    await user.click(screen.getByRole('button', { name: 'Bookmark' }));
    expect(screen.getByRole('button', { name: /Saved \(1\)/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Saved \(1\)/i }));
    expect(screen.getAllByText(/Walking in Faith/).length).toBeGreaterThanOrEqual(1);
  });

  it('transposes chords, adjusts font size, and toggles Stage View in SongDetail', async () => {
    const user = userEvent.setup();
    global.fetch = vi.fn(() =>
      Promise.resolve({ ok: true, json: () => Promise.resolve(sampleSong) })
    );

    const { container } = render(
      <MemoryRouter initialEntries={['/worship/songs/42']}>
        <Routes>
          <Route path="/worship/songs/:id" element={<SongDetail token={null} BASE_URL="" />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Amazing Grace')).toBeInTheDocument();
    });

    const lyricsEl = screen.getByTestId('song-lyrics-body');
    expect(lyricsEl).toHaveTextContent('[C]Amazing [G/B]grace how [Am7]sweet the [F]sound');

    // Transpose +1 twice -> +2
    await user.click(screen.getByRole('button', { name: 'Transpose up' }));
    await user.click(screen.getByRole('button', { name: 'Transpose up' }));
    expect(screen.getByTestId('transpose-offset')).toHaveTextContent('+2');
    expect(lyricsEl).toHaveTextContent('[D]Amazing [A/C#]grace how [Bm7]sweet the [G]sound');

    // Reset key
    await user.click(screen.getByRole('button', { name: /Reset/i }));
    expect(screen.getByTestId('transpose-offset')).toHaveTextContent('Original');
    expect(lyricsEl).toHaveTextContent('[C]Amazing [G/B]grace');

    // Font size A+
    await user.click(screen.getByRole('button', { name: 'Increase font size' }));
    expect(lyricsEl).toHaveStyle({ fontSize: '18px' });

    // Stage View toggle
    await user.click(screen.getByRole('button', { name: /Stage View/i }));
    expect(container.querySelector('.song-stage-mode')).toBeInTheDocument();
  });

  it('renders Chinese labels when language is switched to zh', async () => {
    await i18n.changeLanguage('zh');
    expect(i18n.t('teaching.my_notes_title')).toBe('我的讲道笔记');
    expect(i18n.t('songs.transposer_label')).toBe('移调');
    expect(i18n.t('songs.stage_view')).toBe('舞台模式');
  });
});
