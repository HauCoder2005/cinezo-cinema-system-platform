"use client";

import React, { useCallback } from "react";
import dynamic from "next/dynamic";
import { PageContainer } from "@/components/ui/SectionWindow";
import HeroCarousel from "@/features/home/HeroCarousel";
import MovieCatalogSection from "@/features/home/MovieCatalogSection";
import CinemaExperienceSection from "@/features/home/CinemaExperienceSection";
import NewsPreviewSection from "@/features/home/NewsPreviewSection";
import { useHomeCatalog } from "@/hooks/useHomeCatalog";
import { useQuickBooking } from "@/hooks/useQuickBooking";
import type { HomePageInitialData } from "@/lib/server-api";

const QuickBookingModal = dynamic(() => import("@/features/home/QuickBookingModal"));

interface HomePageProps {
  initialData?: HomePageInitialData;
}

export default function HomePage({ initialData }: HomePageProps) {
  const catalog = useHomeCatalog(initialData);
  const quickBooking = useQuickBooking();
  const { openForMovie, refetch: refetchQuickBooking } = quickBooking;
  const { refetchMovies } = catalog;

  const handleQuickBookById = useCallback(
    (movieId: number) => {
      const found = catalog.allMovies.find((m) => m.id === movieId);
      if (found) {
        openForMovie(found);
      }
    },
    [catalog.allMovies, openForMovie],
  );

  const handleRetryMovies = useCallback(() => {
    refetchMovies();
  }, [refetchMovies]);

  const handleRetryQuickBooking = useCallback(() => {
    refetchQuickBooking();
  }, [refetchQuickBooking]);

  return (
    <main>
      <HeroCarousel
        slides={catalog.heroSlides}
        isLoading={catalog.isLoadingMovies}
        onQuickBookMovie={handleQuickBookById}
      />

      <PageContainer className="py-12 sm:py-16">
        <MovieCatalogSection
          activeTab={catalog.activeTab}
          onTabChange={catalog.setActiveTab}
          nowShowingCount={catalog.nowShowingCount}
          comingSoonCount={catalog.comingSoonCount}
          selectedGenre={catalog.selectedGenre}
          onGenreChange={catalog.setSelectedGenre}
          availableGenres={catalog.availableGenres}
          searchQuery={catalog.searchQuery}
          onSearchChange={catalog.setSearchQuery}
          hasActiveFilters={catalog.hasActiveFilters}
          onClearFilters={catalog.clearFilters}
          movies={catalog.displayedMovies}
          isLoading={catalog.isLoadingMovies}
          isError={catalog.isErrorMovies}
          onRetry={handleRetryMovies}
          onQuickBook={openForMovie}
        />

        <CinemaExperienceSection />

        <NewsPreviewSection posts={catalog.posts} />
      </PageContainer>

      {quickBooking.isOpen && (
        <QuickBookingModal
          movie={quickBooking.selectedMovie}
          isOpen={quickBooking.isOpen}
          isLoading={quickBooking.isLoading}
          isError={quickBooking.isError}
          onRetry={handleRetryQuickBooking}
          availableDates={quickBooking.availableDates}
          activeDateKey={quickBooking.activeDateKey}
          onSelectDate={quickBooking.setSelectedDateKey}
          cinemaGroups={quickBooking.cinemaGroups}
          onSelectShowtime={quickBooking.handleSelectShowtime}
          onClose={quickBooking.closeModal}
        />
      )}
    </main>
  );
}
