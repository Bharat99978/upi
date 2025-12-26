import React, { useState, useEffect, useRef } from 'react';
import { auth, googleProvider, db } from './firebase';
import { signInWithPopup, signOut, onAuthStateChanged, User } from 'firebase/auth';
import { ref, onValue, query, limitToLast, orderByChild } from 'firebase/database';
import { UserProfile, Transaction, AppScreen } from './types';
import { createUserIfNotExists, sendMoney } from './services/paymentService';
import { 
  QrCode, 
  History as HistoryIcon, 
  Home as HomeIcon, 
  User as UserIcon, 
  Scan, 
  Send, 
  Wallet, 
  Search, 
  LogOut, 
  ArrowUpRight, 
  ArrowDownLeft,
  Smartphone,
  Landmark,
  ShieldCheck,
  X
} from 'lucide-react';
import QRCodeGen from './components/QRCodeGen';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';

function App() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [screen, setScreen] = useState<AppScreen>(AppScreen.LOGIN);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Transfer State
  const [transferAmount, setTransferAmount] = useState('');
  const [transferUpi, setTransferUpi] = useState('');
  const [transferStatus, setTransferStatus] = useState<'idle' | 'processing' | 'success' | 'error'>('idle');
  const [transferMsg, setTransferMsg] = useState('');

  // Scanner State
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        setUser(currentUser);
        // Load or create profile
        const userProfile = await createUserIfNotExists(currentUser);
        setProfile(userProfile);
        
        // Listen to balance updates
        const userRef = ref(db, `users/${currentUser.uid}`);
        onValue(userRef, (snapshot) => {
          if (snapshot.exists()) {
            setProfile(snapshot.val());
          }
        });

        // Listen to transactions
        const txRef = query(ref(db, `transactions/${currentUser.uid}`), limitToLast(20));
        onValue(txRef, (snapshot) => {
          if (snapshot.exists()) {
            const data = snapshot.val();
            const txList = Object.values(data) as Transaction[];
            // Sort by timestamp desc
            setTransactions(txList.sort((a, b) => b.timestamp - a.timestamp));
          } else {
            setTransactions([]);
          }
        });

        setScreen(AppScreen.HOME);
      } else {
        setUser(null);
        setProfile(null);
        setScreen(AppScreen.LOGIN);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const handleGoogleLogin = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      console.error("Login failed", error);
    }
  };

  const handleLogout = () => {
    signOut(auth);
    setScreen(AppScreen.LOGIN);
  };

  const handleSendMoney = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    
    setTransferStatus('processing');
    const result = await sendMoney(profile.uid, transferUpi, Number(transferAmount));
    
    if (result.success) {
      setTransferStatus('success');
      setTransferMsg(result.message);
      setTimeout(() => {
        setTransferStatus('idle');
        setTransferAmount('');
        setTransferUpi('');
        setScreen(AppScreen.HOME);
      }, 2000);
    } else {
      setTransferStatus('error');
      setTransferMsg(result.message);
    }
  };

  // Mock Camera Logic
  useEffect(() => {
    let stream: MediaStream | null = null;
    if (screen === AppScreen.SCANNER) {
      navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
        .then(s => {
          stream = s;
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
          }
        })
        .catch(err => console.error("Camera error", err));
    }
    return () => {
      if (stream) stream.getTracks().forEach(track => track.stop());
    };
  }, [screen]);


  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-blue-600">
        <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-b-4 border-white"></div>
      </div>
    );
  }

  // LOGIN SCREEN
  if (screen === AppScreen.LOGIN) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-gradient-to-br from-blue-600 to-indigo-800 p-6">
        <div className="w-24 h-24 bg-white rounded-full flex items-center justify-center mb-8 shadow-xl">
           <ShieldCheck size={48} className="text-blue-600" />
        </div>
        <h1 className="text-3xl font-bold text-white mb-2">SwiftPay</h1>
        <p className="text-blue-100 mb-10 text-center">Fast, Secure UPI Payments for everyone.</p>
        
        <div className="bg-white/10 backdrop-blur-md p-6 rounded-2xl w-full max-w-sm border border-white/20">
          <p className="text-white text-center mb-6 text-sm">Sign in to claim your <span className="font-bold text-yellow-300">₹30 Bonus</span></p>
          <button 
            onClick={handleGoogleLogin}
            className="w-full bg-white text-gray-800 font-bold py-3 px-4 rounded-xl flex items-center justify-center space-x-3 hover:bg-gray-50 transition shadow-lg transform active:scale-95"
          >
            <img src="https://www.google.com/favicon.ico" alt="Google" className="w-5 h-5" />
            <span>Continue with Google</span>
          </button>
        </div>
        <p className="mt-8 text-blue-200 text-xs">By continuing, you agree to our Terms & Conditions.</p>
      </div>
    );
  }

  // QR GENERATION SCREEN
  if (screen === AppScreen.MY_QR) {
    return profile ? <QRCodeGen user={profile} onBack={() => setScreen(AppScreen.HOME)} /> : null;
  }

  // SCANNER SCREEN
  if (screen === AppScreen.SCANNER) {
    return (
      <div className="h-screen bg-black flex flex-col relative">
        <div className="absolute top-4 left-4 z-20">
          <button onClick={() => setScreen(AppScreen.HOME)} className="p-2 bg-black/50 rounded-full text-white">
            <X size={24} />
          </button>
        </div>
        <div className="flex-1 relative overflow-hidden flex items-center justify-center">
          <video ref={videoRef} autoPlay playsInline className="absolute inset-0 w-full h-full object-cover opacity-80"></video>
          <div className="z-10 w-64 h-64 border-2 border-blue-400 rounded-2xl relative">
            <div className="absolute top-0 left-0 w-4 h-4 border-t-4 border-l-4 border-blue-500 -mt-1 -ml-1"></div>
            <div className="absolute top-0 right-0 w-4 h-4 border-t-4 border-r-4 border-blue-500 -mt-1 -mr-1"></div>
            <div className="absolute bottom-0 left-0 w-4 h-4 border-b-4 border-l-4 border-blue-500 -mb-1 -ml-1"></div>
            <div className="absolute bottom-0 right-0 w-4 h-4 border-b-4 border-r-4 border-blue-500 -mb-1 -mr-1"></div>
            <div className="absolute inset-0 bg-blue-500/10 animate-pulse"></div>
          </div>
          <p className="absolute bottom-20 text-white font-medium bg-black/50 px-4 py-1 rounded-full">Point at any UPI QR code</p>
        </div>
        <div className="p-6 bg-white rounded-t-3xl">
           <p className="text-center text-gray-500">Or enter UPI ID manually</p>
           <button 
             onClick={() => setScreen(AppScreen.SEND_MONEY)}
             className="w-full mt-4 bg-blue-600 text-white py-3 rounded-xl font-semibold"
           >
             Enter UPI ID
           </button>
        </div>
      </div>
    );
  }

  // SEND MONEY SCREEN
  if (screen === AppScreen.SEND_MONEY) {
    return (
      <div className="min-h-screen bg-gray-50 p-4">
        <div className="flex items-center mb-6">
          <button onClick={() => setScreen(AppScreen.HOME)} className="p-2 -ml-2 text-gray-600">
             <ArrowDownLeft className="rotate-90" />
          </button>
          <h2 className="text-xl font-bold ml-2">Send Money</h2>
        </div>

        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 mb-6">
           <form onSubmit={handleSendMoney} className="space-y-6">
              <div>
                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">To UPI ID</label>
                <input 
                  type="text" 
                  value={transferUpi}
                  onChange={(e) => setTransferUpi(e.target.value)}
                  placeholder="receiver@upi"
                  className="w-full mt-2 p-3 bg-gray-50 rounded-xl border-none focus:ring-2 focus:ring-blue-500 outline-none text-lg"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Amount</label>
                <div className="relative mt-2">
                   <span className="absolute left-4 top-1/2 -translate-y-1/2 text-2xl font-bold text-gray-400">₹</span>
                   <input 
                    type="number" 
                    value={transferAmount}
                    onChange={(e) => setTransferAmount(e.target.value)}
                    placeholder="0"
                    className="w-full p-4 pl-10 bg-gray-50 rounded-xl border-none focus:ring-2 focus:ring-blue-500 outline-none text-3xl font-bold text-gray-800"
                    required
                    min="1"
                  />
                </div>
                <p className="text-xs text-gray-400 mt-2 text-right">Available Balance: ₹{profile?.balance}</p>
              </div>

              {transferStatus === 'error' && (
                <div className="bg-red-100 text-red-600 p-3 rounded-lg text-sm">{transferMsg}</div>
              )}
              {transferStatus === 'success' && (
                <div className="bg-green-100 text-green-600 p-3 rounded-lg text-sm">{transferMsg}</div>
              )}

              <button 
                type="submit"
                disabled={transferStatus === 'processing' || transferStatus === 'success'}
                className={`w-full py-4 rounded-xl font-bold text-white text-lg shadow-lg transition-all ${
                  transferStatus === 'success' ? 'bg-green-500' : 'bg-blue-600 hover:bg-blue-700 active:scale-95'
                }`}
              >
                {transferStatus === 'processing' ? 'Processing...' : transferStatus === 'success' ? 'Sent!' : 'Pay Now'}
              </button>
           </form>
        </div>
      </div>
    );
  }

  // MAIN APP LAYOUT (Home, History, Profile)
  return (
    <div className="min-h-screen bg-gray-50 pb-24 max-w-md mx-auto relative shadow-2xl">
      
      {/* HEADER */}
      <div className="bg-blue-600 p-6 pb-12 rounded-b-3xl shadow-lg relative overflow-hidden">
        {/* Search Bar */}
        <div className="flex items-center bg-blue-500/50 p-2 rounded-xl mb-6 border border-white/10 backdrop-blur-sm">
            <Search className="text-blue-100 ml-2" size={20} />
            <input 
              type="text" 
              placeholder="Pay anyone on UPI" 
              className="bg-transparent border-none outline-none text-white placeholder-blue-200 ml-3 w-full"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            <div className="w-8 h-8 rounded-full bg-orange-400 flex items-center justify-center text-xs font-bold text-white cursor-pointer" onClick={() => setScreen(AppScreen.PROFILE)}>
              {profile?.displayName?.charAt(0)}
            </div>
        </div>

        {/* Balance Card */}
        <div className="text-white relative z-10">
           <p className="text-blue-200 text-sm font-medium">Total Balance</p>
           <h1 className="text-4xl font-bold mt-1">₹ {profile?.balance.toFixed(2)}</h1>
           <p className="text-xs text-blue-200 mt-1 opacity-80">UPI ID: {profile?.upiId}</p>
        </div>

        {/* Decorative Circles */}
        <div className="absolute -right-10 -top-10 w-40 h-40 bg-white/10 rounded-full blur-2xl"></div>
        <div className="absolute -left-10 bottom-0 w-32 h-32 bg-blue-400/20 rounded-full blur-xl"></div>
      </div>

      {screen === AppScreen.HOME && (
        <div className="px-4 -mt-8 relative z-20 space-y-6">
          
          {/* Quick Actions Grid */}
          <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 grid grid-cols-4 gap-4">
             <ActionBtn icon={Scan} label="Scan QR" onClick={() => setScreen(AppScreen.SCANNER)} color="text-blue-600" />
             <ActionBtn icon={Smartphone} label="To Mobile" onClick={() => setScreen(AppScreen.SEND_MONEY)} color="text-blue-600" />
             <ActionBtn icon={Landmark} label="To Bank" onClick={() => setScreen(AppScreen.SEND_MONEY)} color="text-blue-600" />
             <ActionBtn icon={UserIcon} label="To Self" onClick={() => setScreen(AppScreen.MY_QR)} color="text-blue-600" />
          </div>

          {/* Quick Send Banner */}
          <div className="bg-indigo-900 text-white p-4 rounded-2xl flex items-center justify-between shadow-lg cursor-pointer" onClick={() => setScreen(AppScreen.MY_QR)}>
             <div className="flex items-center space-x-3">
               <div className="bg-white/20 p-2 rounded-lg">
                 <QrCode size={24} />
               </div>
               <div>
                 <h3 className="font-bold">My UPI ID</h3>
                 <p className="text-xs text-indigo-200">Share to receive money</p>
               </div>
             </div>
             <ArrowUpRight className="text-indigo-300" />
          </div>

          {/* Recent Transactions Preview */}
          <div>
            <div className="flex justify-between items-center mb-3 px-1">
              <h3 className="font-bold text-gray-800">Recent Transactions</h3>
              <button onClick={() => setScreen(AppScreen.HISTORY)} className="text-blue-600 text-sm font-medium">View All</button>
            </div>
            <div className="space-y-3">
              {transactions.slice(0, 3).map(tx => (
                <TransactionItem key={tx.id} transaction={tx} />
              ))}
              {transactions.length === 0 && (
                <div className="text-center py-8 text-gray-400 bg-white rounded-2xl">
                   No transactions yet
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {screen === AppScreen.HISTORY && (
        <div className="px-4 py-6">
          <div className="flex items-center mb-6">
            <h2 className="text-xl font-bold text-gray-800">Transaction History</h2>
          </div>
          
          {/* Chart */}
          <div className="h-40 w-full mb-6 bg-white p-2 rounded-xl shadow-sm">
             <ResponsiveContainer width="100%" height="100%">
               <BarChart data={transactions.slice(0,7).reverse().map(t => ({ name: new Date(t.timestamp).getDate(), amt: t.amount }))}>
                 <XAxis dataKey="name" tick={{fontSize: 10}} stroke="#cbd5e1" />
                 <YAxis hide />
                 <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                 <Bar dataKey="amt" fill="#3b82f6" radius={[4, 4, 0, 0]} />
               </BarChart>
             </ResponsiveContainer>
          </div>

          <div className="space-y-3 pb-20">
            {transactions.map(tx => (
              <TransactionItem key={tx.id} transaction={tx} />
            ))}
          </div>
        </div>
      )}

      {screen === AppScreen.PROFILE && profile && (
        <div className="px-4 py-6">
          <div className="bg-white rounded-2xl p-6 shadow-sm text-center mb-6">
            <div className="w-20 h-20 bg-gray-200 rounded-full mx-auto mb-4 overflow-hidden">
               {profile.photoURL ? (
                 <img src={profile.photoURL} alt="Profile" className="w-full h-full object-cover" />
               ) : (
                 <div className="w-full h-full flex items-center justify-center text-2xl font-bold text-gray-500">{profile.displayName?.charAt(0)}</div>
               )}
            </div>
            <h2 className="text-xl font-bold">{profile.displayName}</h2>
            <p className="text-gray-500 text-sm">{profile.email}</p>
            <div className="mt-4 bg-gray-100 inline-block px-4 py-1 rounded-full text-xs font-mono text-gray-600">
               {profile.upiId}
            </div>
          </div>

          <div className="space-y-2">
            <button onClick={handleLogout} className="w-full bg-white p-4 rounded-xl text-left flex items-center text-red-500 font-medium shadow-sm hover:bg-red-50">
               <LogOut className="mr-3" size={20} />
               Log Out
            </button>
          </div>
        </div>
      )}

      {/* BOTTOM NAV */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-100 p-2 px-6 flex justify-between items-center z-50 max-w-md mx-auto shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)]">
         <NavBtn icon={HomeIcon} active={screen === AppScreen.HOME} onClick={() => setScreen(AppScreen.HOME)} label="Home" />
         <NavBtn icon={Scan} active={screen === AppScreen.SCANNER} onClick={() => setScreen(AppScreen.SCANNER)} label="Scan" isMain />
         <NavBtn icon={HistoryIcon} active={screen === AppScreen.HISTORY} onClick={() => setScreen(AppScreen.HISTORY)} label="History" />
      </div>
    </div>
  );
}

// Sub-components
const ActionBtn = ({ icon: Icon, label, onClick, color }: any) => (
  <button onClick={onClick} className="flex flex-col items-center space-y-2 py-2 hover:bg-gray-50 rounded-lg transition">
    <div className={`bg-blue-50 p-3 rounded-xl ${color}`}>
      <Icon size={24} />
    </div>
    <span className="text-xs font-medium text-gray-600">{label}</span>
  </button>
);

const NavBtn = ({ icon: Icon, active, onClick, label, isMain }: any) => (
  <button onClick={onClick} className={`flex flex-col items-center justify-center w-16 relative ${isMain ? '-top-5' : ''}`}>
    <div className={`${isMain ? 'bg-blue-600 text-white w-14 h-14 rounded-full shadow-lg flex items-center justify-center transform hover:scale-105 transition' : active ? 'text-blue-600' : 'text-gray-400'}`}>
      <Icon size={isMain ? 28 : 24} strokeWidth={isMain ? 2.5 : 2} />
    </div>
    {!isMain && <span className={`text-[10px] mt-1 font-medium ${active ? 'text-blue-600' : 'text-gray-400'}`}>{label}</span>}
  </button>
);

const TransactionItem: React.FC<{ transaction: Transaction }> = ({ transaction }) => (
  <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex items-center justify-between">
    <div className="flex items-center space-x-3">
      <div className={`w-10 h-10 rounded-full flex items-center justify-center ${transaction.type === 'credit' ? 'bg-green-100 text-green-600' : 'bg-red-100 text-red-600'}`}>
        {transaction.type === 'credit' ? <ArrowDownLeft size={20} /> : <ArrowUpRight size={20} />}
      </div>
      <div>
        <p className="font-bold text-gray-800 text-sm">{transaction.otherPartyName}</p>
        <p className="text-xs text-gray-500">{new Date(transaction.timestamp).toLocaleDateString()} • {new Date(transaction.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</p>
      </div>
    </div>
    <div className={`text-right font-bold ${transaction.type === 'credit' ? 'text-green-600' : 'text-gray-800'}`}>
      {transaction.type === 'credit' ? '+' : '-'} ₹{transaction.amount}
    </div>
  </div>
);

export default App;