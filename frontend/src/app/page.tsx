import Link from "next/link";
import { Brand, SpaceIcon } from "@/components/SpaceIcon";
import { Starfield } from "@/components/SpaceArt";
import { CelestialScene } from "@/components/CelestialScene";

export default function Home() {
  return <main className="landing">
    <Starfield />
    <header className="landing-nav"><Link href="/"><Brand /></Link>
      <nav><Link href="/dashboard/knowledge">Knowledge Library</Link><Link className="space-button secondary" href="/account">Sign in</Link></nav>
    </header>
    <section className="landing-hero">
      <div className="landing-copy"><span className="eyebrow"><SpaceIcon name="spark" size={17}/> Astronomy research workspace</span>
        <h1>Explore the universe<br/><span>through your lens.</span></h1>
        <p>Analyse sky images, investigate discoveries and ask source-grounded questions in one connected workspace.</p>
        <div className="hero-actions"><Link className="space-button" href="/account">Enter CosmicLens <SpaceIcon name="arrow" size={18}/></Link>
          <Link className="space-button secondary" href="/dashboard/explore">Explore Space</Link></div>
      </div>
      <div className="landing-art"><CelestialScene /></div>
    </section>
    <section className="landing-features" aria-label="Workspace features">
      {([{ icon: "upload", title: "Image analysis", text: "Inspect visual features and uncertainty.", href: "/dashboard/upload" },
        { icon: "assistant", title: "Space Assistant", text: "Ask questions with traceable sources.", href: "/dashboard/assistant" },
        { icon: "research", title: "Research Library", text: "Retrieve passages from your documents.", href: "/dashboard/research" }] as const).map(item =>
        <Link className="landing-feature" key={item.title} href={item.href}><span className="feature-icon"><SpaceIcon name={item.icon}/></span><strong>{item.title}</strong><small>{item.text}</small></Link>)}
    </section>
  </main>;
}
