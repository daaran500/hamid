
import React from 'react';

interface NotificationProps {
  message: string;
  type: 'success' | 'error' | 'info' | 'warning';
}

const Notification: React.FC<NotificationProps> = ({ message, type }) => {
  const colors = {
    success: 'border-green-500',
    error: 'border-red-500',
    info: 'border-blue-500',
    warning: 'border-yellow-500'
  };

  return (
    <div className={`fixed bottom-6 right-6 bg-[#1a1a1a] border-l-4 ${colors[type]} py-3 px-6 rounded shadow-2xl z-[1000] animate-bounce-in`}>
      <div className="text-xs font-bold uppercase tracking-widest mb-1 text-gray-500">
        {type}
      </div>
      <div className="text-sm text-gray-200 font-medium">
        {message}
      </div>
    </div>
  );
};

export default Notification;
