import React, { useEffect, useState } from 'react';
import { User, X } from 'lucide-react';
import { AVATARS } from '@catanible/shared';
import { useGameStore } from '../../store/gameStore';

export const ProfileModal: React.FC = () => {
  const { activeModal, playerName, playerAvatar, setProfile, setActiveModal } =
    useGameStore();

  const [name, setName] = useState(playerName);
  const [avatar, setAvatar] = useState(playerAvatar);

  useEffect(() => {
    if (activeModal === 'profile') {
      setName(playerName);
      setAvatar(playerAvatar);
    }
  }, [activeModal, playerName, playerAvatar]);

  if (activeModal !== 'profile') return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setProfile(name, avatar);
    setActiveModal('none');
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border-2 border-slate-200 shadow-2xl w-full max-w-md overflow-hidden">
        <div className="bg-gradient-to-r from-[#1971c2] to-[#2ea3dd] text-white px-5 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <User className="w-5 h-5" />
            <h2
              className="text-lg font-black"
              style={{ fontFamily: "'Nunito', sans-serif" }}
            >
              Player Profile
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setActiveModal('none')}
            className="p-1 rounded-lg hover:bg-white/20 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-4">
          <div>
            <label className="text-xs font-extrabold uppercase tracking-wider text-slate-500 block mb-1.5">
              Display Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={20}
              required
              className="w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-200 focus:border-sky-500 focus:outline-none font-bold text-slate-900"
            />
          </div>

          <div>
            <label className="text-xs font-extrabold uppercase tracking-wider text-slate-500 block mb-2">
              Choose Avatar
            </label>
            <div className="grid grid-cols-6 gap-2">
              {AVATARS.map((av) => (
                <button
                  key={av}
                  type="button"
                  onClick={() => setAvatar(av)}
                  className={`h-12 rounded-xl text-2xl flex items-center justify-center border-2 transition cursor-pointer ${
                    avatar === av
                      ? 'border-sky-500 bg-sky-50 scale-105 shadow-xs'
                      : 'border-slate-200 bg-slate-50 hover:bg-slate-100'
                  }`}
                >
                  {av}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setActiveModal('none')}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[#37b24d] hover:bg-[#2f9e44] text-white font-black text-sm border-b-4 border-[#237032] cursor-pointer"
            >
              Save Profile
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
