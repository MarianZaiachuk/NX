import BottomNav from "./BottomNav";

export default function Layout({ children }) {
  return (
    <div className="min-h-screen bg-app-bg text-app-text transition-colors duration-200 flex flex-col lg:flex-row">
      <BottomNav />
      <main className="flex-1 min-w-0 pb-24 lg:pb-10">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-4 lg:pt-8">
          {children}
        </div>
      </main>
    </div>
  );
}
