export default function SiteHeader({ register = false }: { register?: boolean }) {
  return <header className="site-header wrap">
    <div className="site-header-zone site-header-left">
      <img className="site-logo dept-logo" src="/logos/dept-logo.png" srcSet="/logos/dept-logo.png 1x, /logos/dept-logo@2x.png 2x" width="240" height="240" alt="Department of Computer Science and Engineering, Artificial Intelligence and Machine Learning logo" />
    </div>
    <div className="site-header-zone site-header-center">
      <a href="/" className="brand">Lumina Forge</a>
      {register && <a href="#register" className="navlink">Register</a>}
    </div>
    <div className="site-header-zone site-header-right">
      <img className="site-logo college-logo" src="/logos/college-logo.svg" width="268" height="227" alt="Rajeev Institute of Technology, Hassan logo" />
    </div>
  </header>;
}
