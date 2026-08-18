export interface AppSettings {
  courseName: string;
  coursePrice: number;
  promptPayId: string;
  bankName: string;
  bankAccountName: string;
  bankAccountNumber: string;
  lineNotifyToken: string;
  googleSpreadsheetId: string;
  adminPasscode: string;
}

export interface Submission {
  id: string;
  createdAt: string;
  name: string;
  surname: string;
  nickname: string;
  province: string;
  occupation: string;
  phone: string;
  desiredDateTime: string;
  slipBase64?: string;
  status: 'pending' | 'approved' | 'rejected';
  syncStatus: 'pending' | 'synced' | 'failed';
  syncError?: string;
}
