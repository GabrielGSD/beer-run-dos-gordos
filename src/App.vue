<template>
  <FeedbackPage v-if="isFeedbackPage" />
  <main v-else-if="isPaymentReturn" class="payment-return-page">
    <PaymentStatusPage @go-home="exitPaymentReturn" />
  </main>
  <StaffRegistrationPage v-else-if="isStaffRegistration" />
  <!-- Tela Dedicada da Staff (Tela Cheia / Mobile Native) -->
  <StaffDashboard
    v-else-if="isStaffMode"
    @exit-staff="exitStaffMode"
  />

  <!-- Tela Dedicada de Inscrição Oficial -->
  <RegistrationPage
    v-else-if="isOfficialRegistrationMode"
    @go-home="exitOfficialRegistrationMode"
  />

  <!-- Site Público Oficial -->
  <div v-else class="app-wrapper">
    <Navbar @open-official-registration="enterOfficialRegistrationMode" />

    <main>
      <HeroSection @open-registration="openRegistration" />
      <HighlightRibbon />
      <StatsSection />
      <RouteSection />
      <SponsorsSection @open-sponsorship="openSponsorship" />
      <KitSection />
      <ManifestoSection @open-registration="openRegistration" />
      <ConfirmedAthletesSection @open-registration="openRegistration" />
    </main>

    <Footer
      @open-registration="openRegistration"
      @open-sponsorship="openSponsorship"
      @open-staff="enterStaffMode"
      @open-official-registration="enterOfficialRegistrationMode"
    />

    <SponsorshipModal :is-open="isSponsorshipOpen" @close="isSponsorshipOpen = false" />
  </div>
</template>

<script setup>
import { defineAsyncComponent, ref, onMounted, onUnmounted } from 'vue'
import PaymentStatusPage from './components/PaymentStatusPage.vue'
import Navbar from './components/Navbar.vue'
import HeroSection from './components/HeroSection.vue'
import HighlightRibbon from './components/HighlightRibbon.vue'
import ManifestoSection from './components/ManifestoSection.vue'
import StatsSection from './components/StatsSection.vue'
import RouteSection from './components/RouteSection.vue'
import KitSection from './components/KitSection.vue'
import ConfirmedAthletesSection from './components/ConfirmedAthletesSection.vue'
import SponsorsSection from './components/SponsorsSection.vue'
import Footer from './components/Footer.vue'
import SponsorshipModal from './components/SponsorshipModal.vue'
const StaffDashboard = defineAsyncComponent(() => import('./components/StaffDashboard.vue'))
const StaffRegistrationPage = defineAsyncComponent(() => import('./components/StaffRegistrationPage.vue'))
const RegistrationPage = defineAsyncComponent(() => import('./components/RegistrationPage.vue'))
const FeedbackPage = defineAsyncComponent(() => import('./components/FeedbackPage.vue'))
import { trackPageView, trackRegistrationClick, trackSponsorshipClick } from './services/analytics.js'

const isPaymentReturn = ref(window.location.pathname === '/pagamento-concluido')
const isFeedbackPage = window.location.pathname.replace(/\/+$/, '') === '/opiniao'
const isStaffRegistration = ref(window.location.pathname.replace(/\/$/, '') === '/cadastro-staff' || window.location.hash === '#cadastro-staff')
function exitPaymentReturn() { window.location.assign('/') }
const isSponsorshipOpen = ref(false)
const isStaffMode = ref(false)
const isOfficialRegistrationMode = ref(false)

function openRegistration(source = 'geral') {
  trackRegistrationClick(source, false)
  enterOfficialRegistrationMode()
}

function openSponsorship(source = 'geral') {
  isSponsorshipOpen.value = true
  trackSponsorshipClick(source)
}

function enterStaffMode() {
  isStaffMode.value = true
  isOfficialRegistrationMode.value = false
  if (window.location.hash !== '#staff') {
    window.location.hash = '#staff'
  }
}

function exitStaffMode() {
  isStaffMode.value = false
  if (window.location.hash === '#staff') {
    history.replaceState(null, '', window.location.pathname + window.location.search)
  }
  trackPageView()
}

function enterOfficialRegistrationMode() {
  isOfficialRegistrationMode.value = true
  isStaffMode.value = false
  if (!window.location.hash.startsWith('#inscricao')) {
    window.location.hash = '#inscricao'
  }
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function exitOfficialRegistrationMode() {
  isOfficialRegistrationMode.value = false
  if (window.location.hash === '#kids' || window.location.hash.startsWith('#cadastro') || window.location.hash.startsWith('#inscricao') || window.location.hash.startsWith('#/inscricao')) {
    history.replaceState(null, '', window.location.pathname + window.location.search)
  }
  trackPageView()
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function handleHashCheck() {
  const hash = window.location.hash || ''
  isStaffRegistration.value = window.location.pathname.replace(/\/$/, '') === '/cadastro-staff' || hash === '#cadastro-staff'
  if (hash === '#staff') {
    isStaffMode.value = true
    isOfficialRegistrationMode.value = false
  } else if (hash === '#kids' || hash.startsWith('#inscricao') || hash.startsWith('#/inscricao') || hash.startsWith('#cadastro')) {
    isOfficialRegistrationMode.value = true
    isStaffMode.value = false
  } else {
    isStaffMode.value = false
    isOfficialRegistrationMode.value = false
  }
  trackPageView()
}

onMounted(() => {
  handleHashCheck()
  window.addEventListener('hashchange', handleHashCheck)
})

onUnmounted(() => {
  window.removeEventListener('hashchange', handleHashCheck)
})
</script>

<style>
.payment-return-page {
  min-height: 100vh;
  min-height: 100svh;
  background-color: var(--bg-parchment);
  background-image: linear-gradient(rgb(247 241 228 / 60%), rgb(247 241 228)), url(/bg02.jpg);
  background-size: cover;
  background-position: top center;
  background-repeat: no-repeat;
}

.app-wrapper {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

main {
  flex: 1;
}
</style>
