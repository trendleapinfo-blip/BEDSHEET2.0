"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import {
  ArrowRight,
  Feather,
  Sparkles,
  Heart,
} from "lucide-react";

export default function AboutPage() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchSession = async () => {
      try {
        const res = await fetch("/api/auth/me");

        if (res.ok) {
          const data = await res.json();
          if (data.authenticated) {
            setUser(data.user);
          }
        }
      } catch (err) {
        console.error("Session check error:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchSession();
  }, []);

  const handleLogout = async () => {
    try {
      const res = await fetch("/api/auth/logout", {
        method: "POST",
      });

      if (res.ok) {
        setUser(null);
        window.location.reload();
      }
    } catch (err) {
      console.error("Logout failed:", err);
    }
  };

  const values = [
    {
      icon: Feather,
      title: "Everyday Comfort",
      description:
        "Bedding designed to make everyday moments feel a little more comfortable.",
    },
    {
      icon: Sparkles,
      title: "Individuality",
      description:
        "Express your personality through designs that feel unmistakably yours.",
    },
    {
      icon: Heart,
      title: "Thoughtful Design",
      description:
        "Bringing together style, simplicity and everyday practicality.",
    },
  ];

  return (
    <div
      id="about-page"
      className="min-h-screen bg-[#032026] text-[#FAF9F6]"
    >
      <Navbar
        user={user}
        loading={loading}
        handleLogout={handleLogout}
      />

      <main>
        {/* 01 — HERO */}
        <section className="bg-[#032026] pt-40 pb-24 md:pt-48 md:pb-32">
          <div className="max-w-[1380px] mx-auto px-6 md:px-16">
            <div className="grid lg:grid-cols-2 gap-12 items-center">

              <div className="space-y-8">
                <p className="text-[#05D4B5] text-xs font-bold tracking-[0.25em] uppercase">
                  The ClosetRush Story
                </p>

                <h1
                  className="text-5xl md:text-7xl lg:text-8xl leading-[1.05] font-medium"
                  style={{
                    fontFamily: "'Cormorant Garamond', Georgia, serif",
                  }}
                >
                  Bedding without
                  <br />
                  <span className="text-[#05D4B5] italic">
                    the boring.
                  </span>
                </h1>

                <p className="text-[#FAF9F6]/75 text-base md:text-lg leading-relaxed max-w-lg">
                  Your room is an extension of who you are.
                  Why should your bedding be any different?
                  At ClosetRush, we bring comfort and
                  personality together.
                </p>

                <Link
                  href="/shop"
                  className="inline-flex items-center gap-4 bg-[#05D4B5] text-[#032026] px-8 py-4 font-bold hover:bg-[#FAF9F6] transition-colors"
                >
                  Explore Collection
                  <ArrowRight size={18} />
                </Link>
              </div>

              <img
                src="/hero_bedding.png"
                alt="ClosetRush bedding collection"
                className="w-full aspect-[4/5] object-cover"
              />

            </div>
          </div>
        </section>

        {/* 02 — BRAND PHILOSOPHY */}
        <section className="bg-[#FAF9F6] text-[#032026] py-20 md:py-28">
          <div className="max-w-[1000px] mx-auto px-6 text-center space-y-8">

            <p className="text-xs font-bold tracking-[0.25em] uppercase">
              Our Philosophy
            </p>

            <h2
              className="text-4xl md:text-6xl"
              style={{
                fontFamily: "'Cormorant Garamond', Georgia, serif",
              }}
            >
              Comfort meets character.
            </h2>

            <p className="text-[#032026]/75 text-base md:text-xl leading-relaxed">
              We believe bedding should be more than
              something you sleep on. It should reflect
              your interests, your mood and your personal
              style.
            </p>

            <p className="text-[#032026]/75 text-base md:text-lg leading-relaxed">
              ClosetRush brings together expressive designs
              and timeless essentials for a generation
              that refuses to blend in.
            </p>

          </div>
        </section>

        {/* 03 — COLLECTIONS */}
        <section className="bg-[#FAF9F6] text-[#032026] pb-24">
          <div className="max-w-[1380px] mx-auto px-6 md:px-16">

            <h2
              className="text-4xl md:text-6xl mb-12"
              style={{
                fontFamily: "'Cormorant Garamond', Georgia, serif",
              }}
            >
              Two collections. Endless personality.
            </h2>

            <div className="grid md:grid-cols-2 gap-8">

              {/* Anime Edit */}
              <div className="bg-[#032026] text-[#FAF9F6]">
                <img
                  src="/cat_double.png"
                  alt="The Anime Edit collection"
                  className="w-full aspect-[4/3] object-cover"
                />

                <div className="p-8 md:p-12 space-y-5">
                  <span className="text-[#05D4B5] text-xs font-bold tracking-widest">
                    COLLECTION — 01
                  </span>

                  <h3 className="font-serif text-4xl">
                    The Anime Edit
                  </h3>

                  <p className="text-[#FAF9F6]/75 leading-relaxed">
                    Inspired by the worlds you love.
                    Bold designs for fans who want
                    their space to tell their story.
                  </p>

                  <Link
                    href="/anime-edit"
                    className="inline-flex items-center gap-3 text-[#05D4B5] font-semibold"
                  >
                    Discover Anime Edit
                    <ArrowRight size={18} />
                  </Link>
                </div>
              </div>

              {/* Classic Edit */}
              <div className="bg-[#032026] text-[#FAF9F6]">
                <img
                  src="/cat_single.png"
                  alt="The Classic Edit collection"
                  className="w-full aspect-[4/3] object-cover"
                />

                <div className="p-8 md:p-12 space-y-5">
                  <span className="text-[#05D4B5] text-xs font-bold tracking-widest">
                    COLLECTION — 02
                  </span>

                  <h3 className="font-serif text-4xl">
                    The Classic Edit
                  </h3>

                  <p className="text-[#FAF9F6]/75 leading-relaxed">
                    Understated designs, timeless
                    aesthetics and effortless style.
                    Made for everyday living.
                  </p>

                  <Link
                    href="/shop"
                    className="inline-flex items-center gap-3 text-[#05D4B5] font-semibold"
                  >
                    Discover Classic Edit
                    <ArrowRight size={18} />
                  </Link>
                </div>
              </div>

            </div>
          </div>
        </section>

        {/* 04 — BRAND VALUES */}
        <section className="bg-[#032026] py-20 md:py-28">
          <div className="max-w-[1380px] mx-auto px-6 md:px-16">

            <div className="text-center mb-16 space-y-4">
              <p className="text-[#05D4B5] text-xs font-bold tracking-[0.25em] uppercase">
                What We Believe In
              </p>

              <h2 className="font-serif text-4xl md:text-6xl">
                More than just bedding.
              </h2>
            </div>

            <div className="grid md:grid-cols-3 gap-8">
              {values.map((value) => {
                const Icon = value.icon;

                return (
                  <div
                    key={value.title}
                    className="border border-[#FAF9F6]/15 p-8 md:p-10 space-y-5"
                  >
                    <Icon
                      size={36}
                      className="text-[#05D4B5]"
                    />

                    <h3 className="font-serif text-3xl">
                      {value.title}
                    </h3>

                    <p className="text-[#FAF9F6]/70 leading-relaxed">
                      {value.description}
                    </p>
                  </div>
                );
              })}
            </div>

          </div>
        </section>

        {/* 05 — FINAL CTA */}
        <section className="bg-[#032026] border-t border-white/10 py-24 md:py-32 text-center">
          <div className="max-w-4xl mx-auto px-6 space-y-8">

            <p className="text-[#05D4B5] text-xs font-bold tracking-[0.3em] uppercase">
              Not Made To Blend In
            </p>

            <h2
              className="text-5xl md:text-8xl leading-tight"
              style={{
                fontFamily: "'Cormorant Garamond', Georgia, serif",
              }}
            >
              Your bed.
              <br />
              <span className="text-[#05D4B5] italic">
                Your rules.
              </span>
            </h2>

            <p className="text-[#FAF9F6]/75 text-lg">
              It's not my problem anymore.
            </p>

            <Link
              href="/shop"
              className="inline-flex items-center gap-4 bg-[#05D4B5] text-[#032026] px-10 py-5 font-bold hover:bg-[#FAF9F6] transition-colors"
            >
              Shop the Collection
              <ArrowRight size={18} />
            </Link>

          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}