export interface UserProfile {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  balance: number;
  upiId: string;
  phoneNumber?: string;
  createdAt: number;
}

export interface Transaction {
  id: string;
  amount: number;
  type: 'credit' | 'debit';
  description: string;
  otherPartyName: string;
  otherPartyUpi: string;
  timestamp: number;
  status: 'success' | 'failed' | 'pending';
}

export enum AppScreen {
  LOGIN = 'LOGIN',
  HOME = 'HOME',
  SCANNER = 'SCANNER',
  MY_QR = 'MY_QR',
  HISTORY = 'HISTORY',
  SEND_MONEY = 'SEND_MONEY',
  PROFILE = 'PROFILE'
}