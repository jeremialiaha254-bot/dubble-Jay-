import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  Heart,
  MessageSquare,
  Pin,
  PlugZap,
  Plus,
  Send,
  Trash2,
  Unplug,
  Users,
  X,
} from 'lucide-react';
import { ActiveViewer, AudiencePlatform, LiveComment } from '../types/studio';

interface ChatViewersDockProps {
  comments: LiveComment[];
  viewers: ActiveViewer[];
  totalViews: number;
  likesCount: number;
  twitchChannel: string;
  twitchStatus: 'disconnected' | 'connecting' | 'connected' | 'error';
  onConnectTwitch: (channel: string) => void;
  onDisconnectTwitch: () => void;
  onSendHostMessage: (text: string) => void;
  onPinCommentToStream: (comment: LiveComment) => void;
  onClearComments: () => void;
  onCopyAudienceLink: () => void;
  onSendLike: () => void;
  onAddCommentsOverlay: () => void;
  onAddLikesViewsOverlay: () => void;
  onClose?: () => void;
}

const PLATFORM_NAMES: Record<AudiencePlatform, string> = {
  twitch: 'Twitch',
  youtube: 'YouTube',
  kick: 'Kick',
  tiktok: 'TikTok',
  host: 'Host',
  room: 'Audience Room',
};

function formatClockTime(ms: number): string {
  return new Date(ms).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function formatPresenceAgo(lastSeenMs: number, nowMs: number): string {
  const sec = Math.max(0, Math.floor((nowMs - lastSeenMs) / 1000));
  if (sec < 10) return 'Active now';
  if (sec < 60) return `${sec}s ago`;
  return `${Math.floor(sec / 60)}m ago`;
}

export const ChatViewersDock: React.FC<ChatViewersDockProps> = ({
  comments,
  viewers,
  totalViews,
  likesCount,
  twitchChannel,
  twitchStatus,
  onConnectTwitch,
  onDisconnectTwitch,
  onSendHostMessage,
  onPinCommentToStream,
  onClearComments,
  onCopyAudienceLink,
  onSendLike,
  onAddCommentsOverlay,
  onAddLikesViewsOverlay,
  onClose,
}) => {
  const [innerTab, setInnerTab] = useState<'comments' | 'viewers'>('comments');
  const [channelInput, setChannelInput] = useState(twitchChannel);
  const [platformFilter, setPlatformFilter] = useState<'all' | AudiencePlatform>('all');
  const [replyText, setReplyText] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const listEndRef = useRef<HTMLDivElement | null>(null);

  const filteredComments = useMemo(() => {
    if (platformFilter === 'all') return comments;
    return comments.filter((c) => c.platform === platformFilter);
  }, [comments, platformFilter]);

  const sortedViewers = useMemo(() => {
    return [...viewers].sort((a, b) => b.lastSeenMs - a.lastSeenMs);
  }, [viewers]);

  const nowMs = Date.now();

  const handleSubmitTwitch = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = channelInput.trim().replace(/^#/, '').toLowerCase();
    if (!clean) return;
    onConnectTwitch(clean);
  };

  const handleSendReply = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = replyText.trim();
    if (!trimmed) return;
    onSendHostMessage(trimmed);
    setReplyText('');
    setTimeout(() => {
      listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 40);
  };

  const handleCopy = () => {
    onCopyAudienceLink();
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {onClose && (
        <div className="flex items-center justify-between px-3 py-1.5 border-b border-[#262E3F] bg-[#0B0E14]">
          <span className="text-[11px] font-semibold text-[#CBD5E1]">
            Live Audience &amp; Comments
          </span>
          <button
            type="button"
            onClick={onClose}
            className="p-0.5 text-[#94A3B8] hover:text-white rounded hover:bg-[#1B212E]"
            title="Close audience panel"
            aria-label="Close audience panel"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
      {/* Twitch Live Chat Connection + Viewer Room Link */}
      <div className="p-3 border-b border-[#262E3F] space-y-2.5 bg-[#0B0E14]/60">
        <form onSubmit={handleSubmitTwitch} className="flex items-center gap-1.5">
          <input
            type="text"
            value={channelInput}
            onChange={(e) => setChannelInput(e.target.value)}
            placeholder="Twitch channel (live chat)..."
            aria-label="Twitch channel name"
            className="flex-1 min-w-0 bg-[#0B0E14] border border-[#262E3F] rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-[#64748B] focus:outline-none focus:border-blue-500"
          />
          {twitchStatus === 'connected' || twitchStatus === 'connecting' ? (
            <button
              type="button"
              onClick={onDisconnectTwitch}
              className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-[#1B212E] hover:bg-[#E11D48] text-[#E6EAF2] hover:text-white border border-[#262E3F] rounded-lg transition-colors whitespace-nowrap shrink-0"
              title="Disconnect live Twitch chat"
            >
              <Unplug className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{twitchStatus === 'connecting' ? 'Connecting' : 'Leave'}</span>
            </button>
          ) : (
            <button
              type="submit"
              disabled={!channelInput.trim()}
              className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white rounded-lg transition-colors whitespace-nowrap shrink-0"
              title="Connect real Twitch IRC live chat"
            >
              <PlugZap className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Connect</span>
            </button>
          )}
        </form>

        <div className="flex items-center justify-between gap-2 text-[11px] text-[#94A3B8]">
          <div className="flex items-center gap-2 min-w-0 font-mono tabular-nums truncate">
            {twitchStatus === 'connected' ? (
              <span className="text-emerald-400 truncate">#{twitchChannel} live</span>
            ) : twitchStatus === 'connecting' ? (
              <span className="truncate">Connecting #{twitchChannel}...</span>
            ) : twitchStatus === 'error' ? (
              <span className="text-rose-400 truncate">Chat connection failed</span>
            ) : (
              <>
                <span className="inline-flex items-center gap-1">
                  <Users className="w-3 h-3 text-slate-400" aria-hidden="true" />
                  {viewers.length}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Eye className="w-3 h-3 text-sky-400" aria-hidden="true" />
                  {totalViews} views
                </span>
                <span className="inline-flex items-center gap-1">
                  <Heart className="w-3 h-3 text-rose-500 fill-rose-500" aria-hidden="true" />
                  {likesCount}
                </span>
              </>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onSendLike}
              className="flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/40 rounded transition-colors"
              title="Trigger a live Like & floating heart burst on overlay"
            >
              <Heart className="w-3 h-3 fill-current" aria-hidden="true" />
              <span>+ Like</span>
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="flex items-center gap-1 text-blue-400 hover:text-blue-300 font-medium whitespace-nowrap shrink-0"
              title="Copy local browser Viewer Room link so viewers can join, like & comment"
            >
              {copiedLink ? (
                <>
                  <Check className="w-3 h-3 text-emerald-400" aria-hidden="true" />
                  <span className="text-emerald-400">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" aria-hidden="true" />
                  <span>Viewer Link</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* 1-Click Live Canvas Overlay Shortcuts */}
        <div className="grid grid-cols-2 gap-1.5 pt-0.5">
          <button
            type="button"
            onClick={onAddCommentsOverlay}
            className="flex items-center justify-center gap-1 px-2 py-1 text-[11px] font-medium bg-[#131720] hover:bg-[#1B212E] text-[#E6EAF2] border border-[#262E3F] rounded-md transition-colors whitespace-nowrap"
            title="Add a live-synced Comments Section box onto the broadcast canvas"
          >
            <Plus className="w-3 h-3 text-blue-400 shrink-0" aria-hidden="true" />
            <span>Comments Overlay</span>
          </button>
          <button
            type="button"
            onClick={onAddLikesViewsOverlay}
            className="flex items-center justify-center gap-1 px-2 py-1 text-[11px] font-medium bg-[#131720] hover:bg-[#1B212E] text-[#E6EAF2] border border-[#262E3F] rounded-md transition-colors whitespace-nowrap"
            title="Add a live-synced Likes & Views HUD onto the broadcast canvas"
          >
            <Plus className="w-3 h-3 text-rose-400 shrink-0" aria-hidden="true" />
            <span>Likes &amp; Views</span>
          </button>
        </div>
      </div>

      {/* Comments vs Viewers Sub-Navigation */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-[#262E3F] gap-2">
        <div className="flex items-center p-0.5 bg-[#0B0E14] border border-[#262E3F] rounded-lg flex-1">
          <button
            type="button"
            onClick={() => setInnerTab('comments')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              innerTab === 'comments'
                ? 'bg-[#1B212E] text-white'
                : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Comments ({comments.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setInnerTab('viewers')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              innerTab === 'viewers'
                ? 'bg-[#1B212E] text-white'
                : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Viewers ({viewers.length})</span>
          </button>
        </div>

        {innerTab === 'comments' && comments.length > 0 && (
          <button
            type="button"
            onClick={onClearComments}
            className="p-1.5 text-[#94A3B8] hover:text-[#F43F5E] rounded-md hover:bg-[#1B212E] shrink-0"
            title="Clear comment feed"
            aria-label="Clear comments"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Main Scrollable Content */}
      {innerTab === 'comments' ? (
        <>
          {comments.length > 0 && (
            <div className="flex items-center gap-1 px-3 py-1.5 border-b border-[#262E3F] overflow-x-auto">
              {(['all', 'twitch', 'room', 'host'] as const).map((plat) => (
                <button
                  key={plat}
                  type="button"
                  onClick={() => setPlatformFilter(plat)}
                  className={`px-2 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap ${
                    platformFilter === plat
                      ? 'bg-[#1B212E] text-white'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {plat === 'all' ? 'All' : PLATFORM_NAMES[plat]}
                </button>
              ))}
            </div>
          )}

          <div className="flex-1 overflow-y-auto p-3 space-y-2.5 min-h-[160px]">
            {filteredComments.length === 0 ? (
              <div className="py-8 px-3 text-center space-y-2">
                <p className="text-xs font-medium text-[#E6EAF2]">
                  No live comments yet
                </p>
                <p className="text-[11px] text-[#94A3B8] leading-relaxed">
                  Enter any live Twitch channel above to stream real viewer chat, share your Viewer Link in another browser tab, or send a host message below.
                </p>
              </div>
            ) : (
              filteredComments.map((comment) => (
                <div
                  key={comment.id}
                  className={`group p-2.5 rounded-lg border transition-colors ${
                    comment.pinned
                      ? 'bg-blue-600/10 border-blue-500/40'
                      : 'bg-[#0B0E14] border-[#262E3F]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-1.5 min-w-0 text-[11px]">
                      <span
                        className="font-semibold truncate"
                        style={{ color: comment.color || '#F8FAFC' }}
                      >
                        {comment.author}
                      </span>
                      <span aria-hidden="true" className="text-[#475569]">
                        ·
                      </span>
                      <span className="text-[#94A3B8] shrink-0">
                        {PLATFORM_NAMES[comment.platform]}
                      </span>
                      {comment.role && comment.role !== 'viewer' && (
                        <>
                          <span aria-hidden="true" className="text-[#475569]">
                            ·
                          </span>
                          <span className="text-blue-400 capitalize shrink-0">
                            {comment.role}
                          </span>
                        </>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onPinCommentToStream(comment)}
                      className={`flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-medium rounded border transition-colors shrink-0 ${
                        comment.pinned
                          ? 'bg-blue-600 border-blue-500 text-white'
                          : 'bg-[#131720] border-[#262E3F] text-[#94A3B8] hover:text-white hover:border-blue-500/60'
                      }`}
                      title="Show this comment live on broadcast canvas"
                    >
                      <Pin className="w-2.5 h-2.5" aria-hidden="true" />
                      <span>{comment.pinned ? 'On Air' : 'Show'}</span>
                    </button>
                  </div>

                  <p className="text-xs text-[#E6EAF2] leading-snug break-words">
                    {comment.text}
                  </p>
                  <span className="block mt-1 text-[10px] font-mono text-[#64748B] tabular-nums">
                    {formatClockTime(comment.timestampMs)}
                  </span>
                </div>
              ))
            )}
            <div ref={listEndRef} />
          </div>

          {/* Host Composer */}
          <form
            onSubmit={handleSendReply}
            className="p-2.5 border-t border-[#262E3F] flex items-center gap-1.5 bg-[#0B0E14]"
          >
            <input
              type="text"
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder="Write comment or host announcement..."
              className="flex-1 min-w-0 bg-[#131720] border border-[#262E3F] rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-[#64748B] focus:outline-none focus:border-blue-500"
            />
            <button
              type="submit"
              disabled={!replyText.trim()}
              className="p-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white rounded-lg transition-colors shrink-0"
              aria-label="Send comment"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </>
      ) : (
        /* Who is Viewing You List */
        <div className="flex-1 overflow-y-auto p-3 space-y-2 min-h-[180px]">
          {sortedViewers.length === 0 ? (
            <div className="py-8 px-3 text-center space-y-2">
              <p className="text-xs font-medium text-[#E6EAF2]">
                No viewers detected yet
              </p>
              <p className="text-[11px] text-[#94A3B8] leading-relaxed">
                Active viewers appear here automatically when someone joins via your Viewer Link or chats in a connected Twitch stream.
              </p>
            </div>
          ) : (
            sortedViewers.map((viewer) => (
              <div
                key={viewer.id}
                className="flex items-center justify-between gap-2 p-2.5 bg-[#0B0E14] border border-[#262E3F] rounded-lg"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#F8FAFC] truncate">
                    {viewer.name}
                  </p>
                  <p className="text-[11px] text-[#94A3B8] truncate">
                    {PLATFORM_NAMES[viewer.platform]}
                    {viewer.role && viewer.role !== 'viewer' ? ` · ${viewer.role}` : ''}
                    {viewer.messageCount > 0 ? ` · ${viewer.messageCount} msg` : ''}
                  </p>
                </div>
                <span className="text-[11px] font-mono text-emerald-400 tabular-nums shrink-0">
                  {formatPresenceAgo(viewer.lastSeenMs, nowMs)}
                </span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
