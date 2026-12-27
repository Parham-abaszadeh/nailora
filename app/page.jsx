import Icons from '../components/Icons';
import Decor from '../components/Decor';
import Header from '../components/Header';
import Hero from '../components/Hero';
import Features from '../components/Features';
import Cards from '../components/Cards';
import Services from '../components/Services';
import Toast from '../components/Toast';

export default function Home() {
  return (
    <>
      <Icons />
      <div className="page">
        <Decor />
        <Header />
        <main>
          <Hero />
          <Features />
          <Cards />
          <Services />
        </main>
      </div>
      <Toast />
    </>
  );
}
