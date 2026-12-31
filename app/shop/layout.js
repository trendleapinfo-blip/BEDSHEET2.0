/**
 * Shop route layout — provides page-specific metadata.
 * The shop page.js is a client component and cannot export metadata directly.
 * This server layout injects the correct title and description for the Shop page.
 *
 * The root layout template is "%s | ClosetRush".
 * The title below becomes "Shop Anime Bedsheets | ClosetRush".
 */

export const metadata = {
  title: "Shop Anime Bedsheets",
  description:
    "Explore ClosetRush anime bedsheets and discover single bedsheet sets with matching pillow covers. Shop the Luffy Anime Edit collection.",
};

export default function ShopLayout({ children }) {
  return <>{children}</>;
}
