import LandingNav from './components/LandingNav';
import HeroSection from './components/HeroSection';
import PhotoStrip from './components/PhotoStrip';
import LandingStory from './components/LandingStory';
import LandingFooter from './components/LandingFooter';

/** Public front page: the satellite hero, farm photos, the people it is for, who uses it.
 * "How it works" was taken off the front page too (owner, 14 Dec 2026).
 * The API (/developers) and app (/app) sections were taken off the front page (owner, 14 Dec 2026).
 * The free EUDR check and the EUDR matrix are on /eudr (Read more on the EUDR card), not here.
 * The Buddy app is offered by "Get the app" in the menu and the hero (a direct download). */
const LandingPage = () => (
  <div className="min-h-screen flex flex-col bg-white text-gray-900 font-sans">
    <LandingNav />
    <HeroSection />
    <PhotoStrip />
    <LandingStory />
    <LandingFooter />
  </div>
);

export default LandingPage;
