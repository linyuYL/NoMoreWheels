import "./style.css";
export const metadata = {
  title: "NoMoreWheels — Discover software",
  description:
    "Find existing solutions and compare requirements against evidence.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
