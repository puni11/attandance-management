export default function manifest() {
  return {
    id: "/",
    name: "GRRAS HRMS",
    short_name: "GRRAS HRMS",
    description: "Employee Attendance and HR Management",
    start_url: "/dashboard/attendance",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#ffffff",
    theme_color: "#111827",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/icons/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}