import "./globals.css";
import cx from "classnames";
import { notoSerifGeorgian } from "./fonts";
import Nav from "@/components/layout/nav";
import { Suspense } from "react";
import Loading from "@/components/home/loading-ui";
import Head from "next/head";

export const metadata = {
  title: "Chat with a Youth Peer Advocate",
  description:
    "Anonymous Chat with a Youth Peer Advocated provided by JustTellOne.org",
  metadataBase: new URL("https://justtellone.org"),
  themeColor: "#FFF",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={notoSerifGeorgian.variable}>
        <div className="fixed h-screen w-full bg-cyan" />
        <Suspense fallback={<Loading />}>
          {/* @ts-expect-error Server Component */}
          <Nav />
        </Suspense>
        <main className="flex min-h-screen w-full flex-col items-center justify-center pt-2">
          {children}
        </main>
      </body>
    </html>
  );
}