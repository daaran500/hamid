
import React from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

const Modal: React.FC<ModalProps> = ({ title, onClose, children }) => {
  return (
    <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="bg-[#1a1a1a] border border-[#333] w-full max-w-md rounded-lg shadow-2xl flex flex-col">
        <div className="flex items-center justify-between p-4 border-b border-[#333]">
          <h3 className="text-sm font-bold text-blue-500 uppercase tracking-widest">{title}</h3>
          <button onClick={onClose} className="p-1 hover:bg-[#252525] rounded text-gray-500"><X size={18}/></button>
        </div>
        <div className="flex-1">
          {children}
        </div>
      </div>
    </div>
  );
};

export default Modal;
