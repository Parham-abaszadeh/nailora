import Icons from '../components/Icons';
import Header from '../components/Header';
import Hero from '../components/Hero';
import Features from '../components/Features';
import Cards from '../components/Cards';
import Services from '../components/Services';
import Modals from '../components/Modals';

export default function Home() {
  return (
    <>
      <Icons />
      <div className="page">
        <Header />
        <main>
          <Hero />
          <Features />
          <Cards />
          <Services />
        </main>
      </div>
      <Modals />
    </>
  );
}
