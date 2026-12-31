import Icons from '../components/Icons';
import Header from '../components/Header';
import Hero from '../components/Hero';
import Features from '../components/Features';
import Cards from '../components/Cards';
import Services from '../components/Services';
import Modals from '../components/Modals';
import About from '../components/About';
import Footer from '../components/Footer';
import Progress from '../components/Progress';

export default function Home() {
  return (
    <>
      <Icons />
      <Progress />
      <div className="page">
        <Header />
        <main>
          <Hero />
          <Features />
          <Cards />
          <Services />
          <About />
        </main>
        <Footer />
      </div>
      <Modals />
    </>
  );
}
