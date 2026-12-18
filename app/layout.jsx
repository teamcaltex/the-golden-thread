import "@fontsource/cormorant-garamond/latin-500.css";
import "@fontsource/cormorant-garamond/latin-500-italic.css";
import "@fontsource/cormorant-garamond/latin-600.css";
import "@fontsource/dm-sans/latin-400.css";
import "@fontsource/dm-sans/latin-500.css";
import "./style.css";

const title = "Izya • By Caltex";
const description = "Discover silk, tissue and occasion sarees from Izya.";

export const metadata = {
  title,
  description,
  openGraph: { title, description, siteName: "Izya", type: "website" },
  twitter: { title, description, card: "summary" },
};
export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
