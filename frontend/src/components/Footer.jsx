import { Youtube, Facebook, Twitter, Linkedin } from "lucide-react";
import { SITE_CONFIG } from "../data/catalog";

export function Footer() {
  return (
    <footer className="site-footer">
      {/* Band 1: Light Blue-Gray Newsletter Bar */}
      <div className="footer-newsletter">
        <div className="container footer-newsletter__inner">
          <div>
            <h3>Free Newsletter &amp; Alerts</h3>
            <p>
              Receive exclusive content, offers and information to help you run your wash - better. When you register at
              Sonny&apos;s, you become part of our community!
            </p>
          </div>
          <a
            href="https://sonnysdirect.com/login.php?action=create_account&show_tpa"
            target="_blank"
            rel="noopener noreferrer"
            className="btn-pill-yellow"
          >
            SIGN UP NOW
          </a>
        </div>
      </div>

      {/* Band 2: Slate Gray Shop CTA & Socials Bar */}
      <div className="footer-social-bar">
        <div className="container footer-social-bar__inner">
          <div style={{ display: "flex", alignItems: "center", gap: "1.25rem", flexWrap: "wrap" }}>
            <a href="/" aria-label="Sonny's Home">
              <img
                src={SITE_CONFIG.logoDarkBg}
                alt="SONNY'S The CarWash Factory"
                style={{ blockSize: 36, inlineSize: "auto" }}
              />
            </a>
            <a href="/shop" className="btn-pill-yellow">
              SHOP SONNY&apos;S
            </a>
          </div>
          <div className="footer-socials">
            <span>Check Us Out On Our Socials:</span>
            <a href="https://www.youtube.com/user/SonnysCarWashFactory" target="_blank" rel="noopener noreferrer" aria-label="YouTube">
              <Youtube size={20} />
            </a>
            <a href="https://www.facebook.com/SonnysCarWashFactory" target="_blank" rel="noopener noreferrer" aria-label="Facebook">
              <Facebook size={19} />
            </a>
            <a href="https://twitter.com/sonnyscarwash" target="_blank" rel="noopener noreferrer" aria-label="Twitter">
              <Twitter size={19} />
            </a>
            <a href="https://www.linkedin.com/company/sonny's-enterprises-inc." target="_blank" rel="noopener noreferrer" aria-label="LinkedIn">
              <Linkedin size={19} />
            </a>
          </div>
        </div>
      </div>

      {/* Band 3: Charcoal 4-Column Footer Links */}
      <div className="footer-links-band">
        <div className="container footer-grid">
          <div>
            <h4>ABOUT US</h4>
            <ul>
              <li><a href="https://sonnysdirect.com/abt_car_wash_why_sonnys" target="_blank" rel="noopener noreferrer">Why SONNY&apos;S Is #1</a></li>
              <li><a href="https://sonnysdirect.com/abt_car_wash_customers" target="_blank" rel="noopener noreferrer">Meet Our Customers</a></li>
              <li><a href="https://sonnysdirect.com/abt_car_wash_news" target="_blank" rel="noopener noreferrer">News &amp; Notices</a></li>
              <li><a href="https://sonnysdirect.com/abt_car_wash_history" target="_blank" rel="noopener noreferrer">Our History</a></li>
              <li><a href="https://sonnysdirect.com/terms" target="_blank" rel="noopener noreferrer">Terms &amp; Conditions</a></li>
              <li><a href="https://sonnysdirect.com/jobs_intro" target="_blank" rel="noopener noreferrer">Careers</a></li>
            </ul>
          </div>

          <div>
            <h4>OUR SOLUTIONS</h4>
            <ul>
              <li><a href="https://sonnysdirect.com/carwash_equipment" target="_blank" rel="noopener noreferrer">CarWash Equipment</a></li>
              <li><a href="/shop">CarWash Parts and Supplies</a></li>
              <li><a href="https://sonnysdirect.com/controls" target="_blank" rel="noopener noreferrer">CarWash Controls</a></li>
              <li><a href="https://sonnysdirect.com/college" target="_blank" rel="noopener noreferrer">CarWash College</a></li>
              <li><a href="https://sonnysdirect.com/consulting" target="_blank" rel="noopener noreferrer">CarWash Consulting</a></li>
              <li><a href="https://sonnysdirect.com/chemistry" target="_blank" rel="noopener noreferrer">CarWash Chemistry</a></li>
              <li><a href="https://www.mrfoamer.com/" target="_blank" rel="noopener noreferrer">CarWash Signage</a></li>
              <li><a href="https://www.slamcarwashmarketing.com/" target="_blank" rel="noopener noreferrer">CarWash Marketing</a></li>
              <li><a href="https://sonnysdirect.com/services" target="_blank" rel="noopener noreferrer">CarWash Services</a></li>
              <li><a href="/shop?category=Vacuums+and+Accessories">CarWash Vacuums</a></li>
              <li><a href="/shop?category=Pumps+and+Accessories">CarWash Backroom</a></li>
              <li><a href="https://sonnysdirect.com/water" target="_blank" rel="noopener noreferrer">CarWash Water</a></li>
              <li><a href="/#innovations">New Innovations</a></li>
            </ul>
          </div>

          <div>
            <h4>SUPPORT</h4>
            <ul>
              <li><a href="/tech-support">Local Sales and Support</a></li>
              <li><a href="/tech-support">How Can We Help You?</a></li>
              <li><a href="/tech-support">RMA Request</a></li>
              <li><a href="/tech-support">Warranty</a></li>
              <li><a href="https://sonnysdirect.com/prd_car_wash_equipment_resources" target="_blank" rel="noopener noreferrer">Product Manuals and Tech Bulletins</a></li>
              <li><a href="/tech-support" style={{ color: "#f6d444", fontWeight: 700 }}>Technical Support</a></li>
              <li><a href="/tech-support">Contact Us</a></li>
            </ul>
          </div>

          <div>
            <h4>LEARNING CENTER</h4>
            <ul>
              <li><a href="https://sonnysdirect.com/lrn_car_wash_index" target="_blank" rel="noopener noreferrer">Become a Car Wash Owner</a></li>
              <li><a href="https://sonnysdirect.com/development" target="_blank" rel="noopener noreferrer">CarWash Remodel</a></li>
              <li><a href="https://sonnysdirect.com/lrn_car_wash_articles" target="_blank" rel="noopener noreferrer">Industry Articles</a></li>
              <li><a href="https://sonnysdirect.com/car_wash_videos_case_studies" target="_blank" rel="noopener noreferrer">Case Study Videos</a></li>
              <li><a href="https://sonnysdirect.com/prd_car_wash_equipment_resources" target="_blank" rel="noopener noreferrer">Free Product Resources</a></li>
            </ul>
          </div>
        </div>
      </div>

      {/* Band 4: Bottom Legal Bar */}
      <div className="footer-bottom-bar">
        <div className="container">
          All prices &amp; availability subject to change without notice &nbsp;|&nbsp; Copyright 2000 - 2026. All Rights
          Reserved &nbsp;|&nbsp; For Sales &amp; Customer Service call 1-800-327-8723
        </div>
      </div>
    </footer>
  );
}
