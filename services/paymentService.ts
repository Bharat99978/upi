import { ref, get, set, update, push, child, runTransaction } from "firebase/database";
import { db } from "../firebase";
import { UserProfile, Transaction } from "../types";

export const createUserIfNotExists = async (user: any): Promise<UserProfile> => {
  const userRef = ref(db, `users/${user.uid}`);
  const snapshot = await get(userRef);

  if (snapshot.exists()) {
    return snapshot.val() as UserProfile;
  } else {
    // New User Bonus Logic: Give RS 30
    const newUser: UserProfile = {
      uid: user.uid,
      email: user.email,
      displayName: user.displayName || 'User',
      photoURL: user.photoURL,
      balance: 30, // Bonus
      upiId: `${user.email?.split('@')[0] || user.uid.substring(0,6)}@swift`,
      createdAt: Date.now()
    };
    
    await set(userRef, newUser);
    
    // Record initial bonus transaction
    const txRef = ref(db, `transactions/${user.uid}`);
    const newTxRef = push(txRef);
    const bonusTx: Transaction = {
      id: newTxRef.key as string,
      amount: 30,
      type: 'credit',
      description: 'Welcome Bonus',
      otherPartyName: 'SwiftPay',
      otherPartyUpi: 'swiftpay@admin',
      timestamp: Date.now(),
      status: 'success'
    };
    await set(newTxRef, bonusTx);

    return newUser;
  }
};

export const sendMoney = async (senderUid: string, receiverUpi: string, amount: number): Promise<{success: boolean, message: string}> => {
  if (amount <= 0) return { success: false, message: "Invalid amount" };

  const senderRef = ref(db, `users/${senderUid}`);
  
  try {
    // 1. Check Balance
    const senderSnapshot = await get(senderRef);
    if (!senderSnapshot.exists()) return { success: false, message: "User not found" };
    
    const senderData = senderSnapshot.val() as UserProfile;
    if (senderData.balance < amount) {
      return { success: false, message: "Insufficient balance" };
    }

    // 2. Mock Receiver Verification (In real app, we query db for upiId)
    // For this demo, we assume the receiver exists if the UPI ID looks valid, 
    // or we can just deduct money from sender to simulate payment.
    
    // Deduct from Sender
    await update(senderRef, {
      balance: senderData.balance - amount
    });

    // Record Transaction for Sender
    const txRef = ref(db, `transactions/${senderUid}`);
    const newTxRef = push(txRef);
    const txData: Transaction = {
      id: newTxRef.key as string,
      amount: amount,
      type: 'debit',
      description: 'Payment Sent',
      otherPartyName: receiverUpi.split('@')[0], // Mock name
      otherPartyUpi: receiverUpi,
      timestamp: Date.now(),
      status: 'success'
    };
    await set(newTxRef, txData);

    return { success: true, message: "Payment Successful" };

  } catch (error: any) {
    console.error("Transaction failed", error);
    return { success: false, message: error.message || "Transaction failed" };
  }
};

export const subscribeToUser = (uid: string, callback: (data: UserProfile) => void) => {
  const userRef = ref(db, `users/${uid}`);
  // Using onValue is better for realtime, but for this strict request I'll use a listener approach handled in components
  // This is a helper for standard fetches
  return get(userRef).then((snap) => {
     if(snap.exists()) callback(snap.val());
  });
};