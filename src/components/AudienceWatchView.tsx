import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Eye, Heart, MessageSquare, Radio, Send, Users } from 'lucide-react';
import { LiveComment } from '../types/studio';

const ROOM_CHANNEL_NAME = 'prismcast_audience_room_v1';

interface RoomSnapshot {
  isLive: boolean;
  streamTitle: string;
  elapsedSec: number;
  viewerCount: number;
  totalViews: number;
  likesCount: number;
  comments: LiveComment[];
}

export const AudienceWatchView: React.FC<{ onExitAudienceMode: () => void }> = ({
  onExitAudienceMode,
}) => {
  const [viewerId] = useState(
    () => `viewer-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
  );
  const [viewerName, setViewerName] = useState(() => {
    try {
      return localStorage.getItem('prismcast_viewer_name') || 'Guest Viewer';
    } catch {
      return 'Guest Viewer';
    }
  });
  const [joined, setJoined] = useState(true);
  const [commentText, setCommentText] = useState('');
  const [snapshot, setSnapshot] = useState<RoomSnapshot>({
    isLive: false,
    streamTitle: 'DUBBLE CAST STUDIO',
    elapsedSec: 0,
    viewerCount: 1,
    totalViews: 1,
    likesCount: 0,
    comments: [],
  });
  const [likePulse, setLikePulse] = useState(false);
  const channelRef = useRef<BroadcastChannel | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem('prismcast_viewer_name', viewerName);
    } catch {
      // ignore
    }
  }, [viewerName]);

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const ch = new BroadcastChannel(ROOM_CHANNEL_NAME);
    channelRef.current = ch;

    ch.onmessage = (ev) => {
      const msg = ev.data;
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'studio_state') {
        setSnapshot({
          isLive: Boolean(msg.isLive),
          streamTitle: msg.streamTitle || 'DUBBLE CAST STUDIO',
          elapsedSec: Number(msg.elapsedSec || 0),
          viewerCount: Number(msg.viewerCount || 1),
          totalViews: Number(msg.totalViews ?? msg.viewerCount ?? 1),
          likesCount: Number(msg.likesCount || 0),
          comments: Array.isArray(msg.comments) ? msg.comments : [],
        });
      }
    };

    const sendHeartbeat = () => {
      if (!joined) return;
      ch.postMessage({
        type: 'viewer_heartbeat',
        viewer: {
          id: viewerId,
          name: viewerName.trim() || 'Guest Viewer',
          platform: 'room',
          role: 'viewer',
        },
      });
    };

    sendHeartbeat();
    const hbId = setInterval(sendHeartbeat, 3000);

    return () => {
      clearInterval(hbId);
      ch.postMessage({ type: 'viewer_leave', viewerId });
      ch.close();
      channelRef.current = null;
    };
  }, [joined, viewerId, viewerName]);

  const handleSendComment = (e: React.FormEvent) => {
    e.preventDefault();
    const text = commentText.trim();
    if (!text || !channelRef.current) return;
    if (!joined) setJoined(true);

    channelRef.current.postMessage({
      type: 'viewer_comment',
      viewerId,
      author: viewerName.trim() || 'Guest Viewer',
      text,
      timestampMs: Date.now(),
    });
    setCommentText('');
  };

  const handleSendLike = () => {
    if (!joined) setJoined(true);
    setSnapshot((prev) => ({ ...prev, likesCount: prev.likesCount + 1 }));
    setLikePulse(true);
    setTimeout(() => setLikePulse(false), 300);
    channelRef.current?.postMessage({
      type: 'viewer_like',
      viewerId,
      author: viewerName.trim() || 'Guest Viewer',
      timestampMs: Date.now(),
    });
  };

  return (
    <div className="min-h-screen bg-[#0B0E14] text-[#E6EAF2] flex flex-col">
      <header className="flex items-center justify-between px-4 sm:px-6 h-14 border-b border-[#262E3F] bg-[#131720]">
        <div className="flex items-center gap-3 min-w-0">
          <span className="font-display text-sm sm:text-base font-bold text-white truncate">
            {snapshot.streamTitle}
          </span>
          <span className="text-xs text-[#94A3B8] font-mono tabular-nums shrink-0">
            {snapshot.isLive ? 'LIVE NOW' : 'STANDBY'}
          </span>
        </div>

        <button
          type="button"
          onClick={onExitAudienceMode}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#0B0E14] hover:bg-[#1B212E] text-[#E6EAF2] border border-[#262E3F] rounded-lg transition-colors shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Back to Studio</span>
        </button>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto p-4 sm:p-6 flex flex-col gap-5">
        <div className="bg-[#131720] border border-[#262E3F] rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
              <Radio
                className={`w-4 h-4 ${snapshot.isLive ? 'text-[#F43F5E]' : 'text-[#64748B]'}`}
                aria-hidden="true"
              />
              <span>
                {snapshot.isLive
                  ? 'Broadcast active in your studio tab'
                  : 'Waiting for broadcaster to go live'}
              </span>
              <span aria-hidden="true">·</span>
              <Users className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="font-mono tabular-nums">{snapshot.viewerCount} watching</span>
              <span aria-hidden="true">·</span>
              <Eye className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
              <span className="font-mono tabular-nums">{snapshot.totalViews} views</span>
              <span aria-hidden="true">·</span>
              <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500" aria-hidden="true" />
              <span className="font-mono tabular-nums">{snapshot.likesCount} likes</span>
            </div>
            <p className="text-xs text-[#64748B]">
              Your likes, views, and comments sync in real time onto the studio stream overlay.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <input
              type="text"
              value={viewerName}
              onChange={(e) => setViewerName(e.target.value)}
              placeholder="Your display name"
              className="w-36 bg-[#0B0E14] border border-[#262E3F] rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
            />
            <button
              type="button"
              onClick={handleSendLike}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-transform ${
                likePulse ? 'scale-105' : ''
              } bg-rose-600/20 hover:bg-rose-600 border-rose-500/60 text-rose-200 hover:text-white`}
              title="Send live heart reaction"
            >
              <Heart className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
              <span>Like</span>
            </button>
            <button
              type="button"
              onClick={() => setJoined((j) => !j)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                joined
                  ? 'bg-emerald-600/20 border-emerald-500 text-emerald-300'
                  : 'bg-blue-600 border-blue-500 text-white'
              }`}
            >
              {joined ? 'Viewing' : 'Join'}
            </button>
          </div>
        </div>

        <div className="flex-1 bg-[#131720] border border-[#262E3F] rounded-xl flex flex-col overflow-hidden min-h-[360px]">
          <div className="flex items-center gap-2 px-4 py-3 border-b border-[#262E3F]">
            <MessageSquare className="w-4 h-4 text-blue-400" aria-hidden="true" />
            <h2 className="font-display text-xs font-semibold text-white">
              Live Stream Chat ({snapshot.comments.length})
            </h2>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
            {snapshot.comments.length === 0 ? (
              <p className="text-xs text-[#94A3B8] text-center py-12">
                No comments yet. Send a message below to appear in the studio feed.
              </p>
            ) : (
              snapshot.comments.map((c) => (
                <div
                  key={c.id}
                  className="p-2.5 bg-[#0B0E14] border border-[#262E3F] rounded-lg"
                >
                  <div className="flex items-center justify-between gap-2 mb-1 text-[11px]">
                    <span className="font-semibold" style={{ color: c.color || '#F8FAFC' }}>
                      {c.author}
                    </span>
                    <span className="font-mono text-[#64748B] tabular-nums">
                      {new Date(c.timestampMs).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className="text-xs text-[#E6EAF2]">{c.text}</p>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={handleSendComment}
            className="p-3 border-t border-[#262E3F] bg-[#0B0E14] flex items-center gap-2"
          >
            <input
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Write a live comment..."
              className="flex-1 bg-[#131720] border border-[#262E3F] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500"
            />
            <button
              type="submit"
              disabled={!commentText.trim()}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white rounded-lg transition-colors"
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Send</span>
            </button>
          </form>
        </div>
      </main>
    </div>
  );
};
