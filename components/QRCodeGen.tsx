import React from 'react';
import { UserProfile } from '../types';
import { Check, Copy, Share2 } from 'lucide-react';

interface Props {
  user: UserProfile;
  onBack: () => void;
}

const QRCodeGen: React.FC<Props> = ({ user, onBack }) => {
  const [copied, setCopied] = React.useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(user.upiId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Generate a reproducible geometric pattern based on string
  const generatePattern = (seed: string) => {
    // Mock QR pattern for visual aesthetic
    return (
      <svg viewBox="0 0 100 100" className="w-full h-full text-black">
        <rect x="0" y="0" width="100" height="100" fill="white" />
        {/* Position Detection Markers */}
        <rect x="10" y="10" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="5" />
        <rect x="15" y="15" width="10" height="10" fill="currentColor" />
        
        <rect x="70" y="10" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="5" />
        <rect x="75" y="15" width="10" height="10" fill="currentColor" />
        
        <rect x="10" y="70" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="5" />
        <rect x="15" y="75" width="10" height="10" fill="currentColor" />

        {/* Random Data Dots based on UPI ID length/hash mock */}
        {Array.from({ length: 40 }).map((_, i) => (
           <rect 
             key={i} 
             x={10 + (i % 8) * 10} 
             y={40 + Math.floor(i / 8) * 10} 
             width="6" 
             height="6" 
             fill="currentColor" 
             opacity={user.uid.charCodeAt(i % user.uid.length) % 2 === 0 ? 1 : 0} 
           />
        ))}
      </svg>
    );
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[80vh] p-6 bg-blue-600">
      <div className="bg-white p-8 rounded-3xl shadow-2xl w-full max-w-sm flex flex-col items-center animate-fade-in-up">
        <h2 className="text-xl font-bold text-gray-800 mb-2">Receive Money</h2>
        <p className="text-gray-500 text-sm mb-6">Scan this code to pay me</p>

        <div className="w-64 h-64 bg-gray-100 rounded-xl overflow-hidden mb-6 border-4 border-white shadow-inner">
           {generatePattern(user.upiId)}
        </div>

        <div className="flex items-center space-x-2 mb-6 bg-gray-100 px-4 py-2 rounded-full">
          <span className="text-sm font-semibold text-gray-700">{user.upiId}</span>
          <button onClick={handleCopy} className="text-blue-600 focus:outline-none">
             {copied ? <Check size={16} /> : <Copy size={16} />}
          </button>
        </div>

        <div className="text-center">
            <h3 className="font-bold text-lg">{user.displayName}</h3>
            <p className="text-gray-500 text-sm">{user.phoneNumber || user.email}</p>
        </div>
      </div>

      <div className="mt-8 flex space-x-4">
        <button className="flex items-center space-x-2 bg-white/20 text-white px-6 py-3 rounded-full backdrop-blur-md hover:bg-white/30 transition">
          <Share2 size={20} />
          <span>Share QR</span>
        </button>
      </div>
      
       <button onClick={onBack} className="mt-8 text-white/80 underline text-sm">
          Back to Home
      </button>
    </div>
  );
};

export default QRCodeGen;