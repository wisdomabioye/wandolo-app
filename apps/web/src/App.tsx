// Route table. Share routes render the "open in app" fallback.

import { Route, Routes } from 'react-router-dom';
import { Layout } from './Layout';
import { Home } from './pages/Home';
import { Privacy } from './pages/Privacy';
import { Terms } from './pages/Terms';
import { ShareFallback } from './pages/ShareFallback';
import { NotFound } from './pages/NotFound';

export function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/share/country/:code" element={<ShareFallback kind="country" />} />
        <Route path="/share/challenge/:id" element={<ShareFallback kind="challenge" />} />
        <Route path="/share/achievement/:id" element={<ShareFallback kind="achievement" />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Layout>
  );
}
