import { POLICY_TITLES, type PolicyId } from "@kajal/content";
import { useEffect } from "react";
import { createBrowserRouter, isRouteErrorResponse, Navigate, type RouteObject, RouterProvider, useParams, useRouteError } from "react-router";
import { AboutPage } from "@/features/about/AboutPage";
import { ContactPage } from "@/features/contact/ContactPage";
import { refreshContent } from "@/features/content/contentStore";
import { HomePage } from "@/features/home/HomePage";
import { LearnPage } from "@/features/learn/LearnPage";
import { NotePage } from "@/features/learn/NotePage";
import { PolicyPage } from "@/features/policies/PolicyPage";
import { FindOrderPage } from "@/features/shop/FindOrderPage";
import { OrderPage } from "@/features/shop/OrderPage";
import { ProductPage } from "@/features/shop/ProductPage";
import { ShopPage } from "@/features/shop/ShopPage";
import { WorkDetailPage } from "@/features/work/WorkDetailPage";
import { WorkPage } from "@/features/work/WorkPage";
import { Frame } from "./Frame";
import { NotFoundPage } from "./NotFoundPage";

function Trouble() {
  const error = useRouteError();
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFoundPage />;
  return <div className="wrap py-32"><h1 className="text-title">This page didn’t load</h1><p className="mt-4 text-big">Check your internet connection, then reload it.</p><button type="button" className="button mt-6" onClick={() => location.reload()}>Reload</button></div>;
}
/** Links to the pages of the old website. */
const Moved = ({ to }: { to: string }) => { const { id } = useParams(); return <Navigate to={id ? `${to}/${id}` : to} replace />; };
const moved = (from: string, to: string): RouteObject[] => [{ path: from, element: <Moved to={to} /> }, { path: `${from}/:id`, element: <Moved to={to} /> }];

const router = createBrowserRouter([{
  element: <Frame />, errorElement: <Trouble />, hydrateFallbackElement: <div />,
  children: [
    { index: true, element: <HomePage /> },
    { path: "work", element: <WorkPage /> }, { path: "work/:id", element: <WorkDetailPage /> },
    { path: "learn", element: <LearnPage /> }, { path: "learn/:id", element: <NotePage /> },
    { path: "shop", element: <ShopPage /> }, { path: "shop/:id", element: <ProductPage /> },
    { path: "orders", element: <FindOrderPage /> }, { path: "orders/:id", element: <OrderPage /> },
    { path: "about", element: <AboutPage /> }, { path: "contact", element: <ContactPage /> },
    ...(Object.keys(POLICY_TITLES) as PolicyId[]).map(id => ({ path: id, element: <PolicyPage id={id} /> })),
    { path: "manage", lazy: async () => ({ Component: (await import("@/features/manage/ManagePage")).ManagePage }) },
    ...moved("projects", "/work"), ...moved("article", "/learn"), ...moved("products", "/shop"),
    { path: "refund", element: <Navigate to="/refunds" replace /> }, { path: "license", element: <Navigate to="/licence" replace /> },
    { path: "login", element: <Navigate to="/manage" replace /> }, { path: "dashboard", element: <Navigate to="/manage" replace /> },
    { path: "*", element: <NotFoundPage /> },
  ],
}]);

export function App() {
  useEffect(() => { void refreshContent(); }, []);
  return <RouterProvider router={router} />;
}
