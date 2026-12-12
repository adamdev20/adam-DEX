import { Bookmark, Compass, Trophy, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function MobileNav({ route, onNavigate }) {
  const { user, setAuthModalOpen } = useAuth();

  const items = [
    { name: 'home', label: 'Explore', icon: Compass },
    { name: 'library', label: 'Library', icon: Bookmark },
    { name: 'leaderboard', label: 'Rank', icon: Trophy },
    { name: 'profile', label: 'Account', icon: User },
  ];

  const handlePress = (name) => {
    if (name === 'profile' && !user) {
      setAuthModalOpen(true);
      return;
    }
    onNavigate({ name });
  };

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-zinc-800/90 bg-[#09090B]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm md:hidden">
      <div className="grid h-14 grid-cols-4">
        {items.map((item) => {
          const Icon = item.icon;
          const active = route.name === item.name;
          return (
            <button
              key={item.name}
              type="button"
              onClick={() => handlePress(item.name)}
              className={`flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors ${
                active ? 'text-zinc-100' : 'text-zinc-500'
              }`}
            >
              <Icon className="h-4 w-4" strokeWidth={active ? 2 : 1.75} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
