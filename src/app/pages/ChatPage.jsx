import { useParams, Link } from "react-router";
import { TopNav } from "../components/TopNav";
import { BottomNav } from "../components/BottomNav";
import { Avatar, AvatarFallback } from "../components/ui/avatar";
import { Badge } from "../components/ui/badge";
import { ArrowLeft } from "lucide-react";
import { PP_COLORS } from "../utils/ppStyles";
import { mockChatRooms, mockMessages } from "../data/mockData";
const directChatNameById = {
  "2": "이사진",
  "3": "박여행",
  "4": "최렌즈",
  "5": "정셔터",
  "8": "서뷰파인더",
  "9": "한찰칵",
  "10": "조인화"
};
function ChatPage() {
  const { id, userId } = useParams();
  if (id || userId) {
    const recipient = userId && Object.hasOwn(directChatNameById, userId)
      ? directChatNameById[userId]
      : null;
    const room = userId ? null : mockChatRooms.find((candidate) => candidate.id === id);
    const chatTitle = recipient ? `${recipient}님과의 대화` : room?.name ?? "채팅을 찾을 수 없어요";
    const messages = room ? mockMessages.filter((msg) => msg.roomId === room.id) : [];
    return <div className="h-screen flex flex-col bg-gray-50">
        {
      /* Header */
    }
        <div className="bg-white border-b border-gray-200 px-4 py-3 flex items-center gap-3">
          <Link to="/chat" aria-label="채팅 목록으로 돌아가기" className="inline-flex h-9 w-9 items-center justify-center rounded-md">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div className="flex-1">
            <h2 className="font-semibold">{chatTitle}</h2>
            {recipient && <p className="text-xs text-gray-500">1:1 메시지</p>}
          </div>
        </div>

        {
      /* Messages */
    }
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {!room && !recipient && <p>채팅 목록에서 대화방을 선택해 주세요.</p>}
          {recipient && <p>아직 1:1 채팅을 시작할 수 없어요.</p>}
          {room && messages.length === 0 && <p>표시할 메시지가 없어요.</p>}
          {messages.map((msg) => {
      const isMe = msg.senderId === "me";
      return <div
        key={msg.id}
        className={`flex gap-3 ${isMe ? "flex-row-reverse" : ""}`}
      >
                {!isMe && <Avatar className="w-8 h-8">
                    <AvatarFallback>{msg.senderName[0]}</AvatarFallback>
                  </Avatar>}
                <div className={`flex flex-col ${isMe ? "items-end" : ""}`}>
                  {!isMe && <span className="text-xs text-gray-600 mb-1">
                      {msg.senderName}
                    </span>}
                  <div
        className={`rounded-2xl px-4 py-3 ${isMe ? "text-white" : "bg-white text-gray-900"}`}
        style={isMe ? { backgroundColor: PP_COLORS.sage } : {}}
      >
                    <p>{msg.content}</p>
                  </div>
                  <span className="text-xs text-gray-500 mt-1">
                    {msg.timestamp}
                  </span>
                </div>
              </div>;
    })}
        </div>

        {room && <p className="border-t border-gray-200 bg-white p-4 text-center text-sm text-gray-600">
          아직 메시지를 보낼 수 없어요.
        </p>}
      </div>;
  }
  return <div className="min-h-screen bg-gray-50 pb-20 lg:pb-4">
      <TopNav title="💬 채팅" />

      <div className="pt-14">
        <div className="max-w-7xl mx-auto px-4 py-6">
          <div className="space-y-2">
            {mockChatRooms.map((room) => <Link key={room.id} to={`/chat/${room.id}`}>
                <div className="bg-white rounded-2xl p-4 shadow-sm hover:shadow-md transition-all hover:-translate-y-0.5 flex items-center gap-4">
                  <Avatar className="w-14 h-14" style={{ backgroundColor: `${PP_COLORS.lime}40` }}>
                    <AvatarFallback style={{ color: PP_COLORS.olive }}>
                      {room.name[0]}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-semibold text-gray-900 truncate">
                        {room.name}
                      </h3>
                      {room.unreadCount > 0 && <Badge style={{ backgroundColor: PP_COLORS.sage }}>{room.unreadCount}</Badge>}
                    </div>
                    <p className="text-sm text-gray-600 truncate">
                      {room.lastMessage}
                    </p>
                  </div>
                  <div className="text-xs text-gray-500">
                    {room.timestamp}
                  </div>
                </div>
              </Link>)}
          </div>

          {mockChatRooms.length === 0 && <div className="text-center py-20">
              <div className="text-6xl mb-4">💬</div>
              <h3 className="font-semibold text-xl mb-2">아직 채팅방이 없어요</h3>
              <p className="text-gray-600">모임에 참여하면 채팅�� 시작할 수 있어요!</p>
            </div>}
        </div>
      </div>

      <BottomNav />
    </div>;
}
export {
  ChatPage
};
