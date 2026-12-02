export interface Question {
  id: string;
  roomCode: string;
  author: string;
  content: string;
  category: 'General' | 'Product' | 'Engineering' | 'Design';
  upvotes: number;
  createdAt: number;
  isAnswered: boolean;
  isPinned?: boolean;
  syncStatus?: 'synced' | 'pending';
}

export interface PollOption {
  id: string;
  text: string;
  votes: number;
}

export interface Poll {
  id: string;
  roomCode: string;
  question: string;
  options: PollOption[];
  totalVotes: number;
  isActive: boolean;
}

export type QuestionFilter = 'all' | 'popular' | 'unanswered' | 'answered' | 'General' | 'Product' | 'Engineering' | 'Design';
export type QuestionSort = 'upvotes' | 'newest' | 'oldest';

export type ConnectionStatus = 'connected' | 'connecting' | 'disconnected';

export interface WebSocketMessage<T = any> {
  action: 
    | 'send_question' 
    | 'upvote_question' 
    | 'mark_answered' 
    | 'pin_question'
    | 'delete_question'
    | 'create_poll'
    | 'vote_poll' 
    | 'broadcast' 
    | 'sync_state' 
    | 'toggle_qa' 
    | 'list_rooms' 
    | 'create_room' 
    | 'room_created'
    | 'check_room'
    | 'room_checked'
    | 'end_room'
    | 'room_ended'
    | 'leave_room'
    | 'verify_host'
    | 'host_verified'
    | 'room_presence'
    | 'room_reaction'
    | 'error' 
    | 'success'
    | 'ping';
  payload?: T;
  timestamp?: number;
}
