'use client';

// Public board-results page (রেজাল্ট) — approved mockup
// result-page-board-results-v2 (2026-12-22). Board results moved
// off the homepage to this page; the nav "রেজাল্ট" (green-gold
// header/hamburger/footer + classic hamburger) links here and
// the nav item is highlighted. Green-gold chrome like /faculty
// (a new route with no classic counterpart); all institution
// name/logo/data come from the DB, so a customer site shows only
// its own. Empty results show a "শীঘ্রই প্রকাশ করা হবে" state.
import NewHeader, { NewFooter } from '@/components/template/NewHeader';
import Reveal from '@/components/template/Reveal';
import BoardResultsSection from '@/components/BoardResultsSection';

export default function ResultsPage() {
  return (
    <div className="nt-page">
      <Reveal />
      <NewHeader active="results" />
      <main>
        <BoardResultsSection variant="green" />
      </main>
      <NewFooter />
    </div>
  );
}
