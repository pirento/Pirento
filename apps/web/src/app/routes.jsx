// The route table: every page, its layout (site, app or sign-in), loaded lazily.
import {lazy} from 'react';
import {Home} from '../features/ecosystem/HomePage';
import {NotFound} from '../features/ecosystem/NotFoundPage';

// Pages load on first visit, so the home page ships the least JavaScript.
const page = (load, name) => lazy(() => load().then((m) => ({default: m[name]})));

/**
 * Every page of the site, in matching order. To add a page: write it under
 * features/<area>/, then add one line here. Product sites (/:slug) stay last,
 * so a fixed path like /verify is never mistaken for a product.
 */
export const ROUTES = [
  // Pirento Ecosystem
  {path: '/', element: <Home />},
  {path: '/products', Page: page(() => import('../features/ecosystem/ProductsPage'), 'Products')},
  {path: '/products/:slug', Page: page(() => import('../features/products/ProductDashboardPage'), 'ProductRedirect')},

  // Signing in and the shared account
  {path: '/login', layout: 'auth', Page: page(() => import('../features/auth/LoginPage'), 'Login')},
  {path: '/admin/login', layout: 'auth', Page: page(() => import('../features/auth/LoginPage'), 'StaffLogin')},
  {path: '/continue', layout: 'auth', Page: page(() => import('../features/auth/ContinuePage'), 'Continue')},
  {path: '/register', layout: 'auth', Page: page(() => import('../features/auth/RegisterPage'), 'Register')},
  {
    path: '/forgot-password',
    layout: 'auth',
    Page: page(() => import('../features/auth/ForgotPasswordPage'), 'ForgotPassword'),
  },
  {
    path: '/forgot-user-id',
    layout: 'auth',
    Page: page(() => import('../features/auth/ForgotUserIdPage'), 'ForgotUserId'),
  },
  {path: '/about', Page: page(() => import('../features/about/AboutPage'), 'About')},
  {path: '/terms', Page: page(() => import('../features/ecosystem/LegalPage'), 'Terms')},
  {path: '/privacy', Page: page(() => import('../features/ecosystem/LegalPage'), 'Privacy')},
  {path: '/refunds', Page: page(() => import('../features/ecosystem/LegalPage'), 'Refunds')},
  {path: '/dashboard', layout: 'app', Page: page(() => import('../features/account/DashboardPage'), 'Dashboard')},
  {
    path: '/notifications',
    layout: 'app',
    Page: page(() => import('../features/notices/NotificationsPage'), 'Notifications'),
  },
  {path: '/whatsapp', layout: 'app', Page: page(() => import('../features/notices/WhatsAppPanel'), 'WhatsApp')},
  {path: '/account', layout: 'app', Page: page(() => import('../features/account/AccountPage'), 'Account')},
  {path: '/wallet', layout: 'app', Page: page(() => import('../features/account/WalletPage'), 'Wallet')},

  // Buying: catalogue, service pages, checkout, orders
  {path: '/legal/services', Page: page(() => import('../features/legal/CataloguePage'), 'Legal')},
  {path: '/services/:slug', Page: page(() => import('../features/legal/ServicePage'), 'Service')},
  {path: '/checkout/:slug', Page: page(() => import('../features/orders/CheckoutPage'), 'Checkout')},
  {path: '/orders', layout: 'app', Page: page(() => import('../features/account/HubPages'), 'AllOrders')},
  {path: '/receipts', layout: 'app', Page: page(() => import('../features/account/HubPages'), 'AllReceipts')},
  {path: '/payments', layout: 'app', Page: page(() => import('../features/account/HubPages'), 'AllPayments')},
  {
    path: '/invoices/print',
    layout: 'app',
    Page: page(() => import('../features/orders/InvoiceYearPrint'), 'InvoiceYearPrint'),
  },
  {path: '/invoices/:id', layout: 'app', Page: page(() => import('../features/orders/InvoicePage'), 'InvoicePage')},
  {path: '/subscriptions', layout: 'app', Page: page(() => import('../features/account/HubPages'), 'Subscriptions')},
  {path: '/orders/:id', Page: page(() => import('../features/orders/OrderPage'), 'OrderPage')},

  // Public checks and help
  {path: '/intern/companies/:id', Page: page(() => import('../features/learning/CompanyPage'), 'CompanyPage')},
  {path: '/intern/u/:handle', Page: page(() => import('../features/learning/PortfolioPage'), 'Portfolio')},
  {path: '/gift/:token', Page: page(() => import('../features/giftox/GiftAddressPage'), 'GiftAddressPage')},
  {path: '/green/drives/:slug', Page: page(() => import('../features/green/plus/GreenPages'), 'DrivePage')},
  {path: '/green/map', Page: page(() => import('../features/green/plus/GreenPages'), 'GreenMap')},
  {path: '/green/gift/:token', Page: page(() => import('../features/green/plus/GreenPages'), 'GreenGiftPage')},
  {path: '/green/teams/:code', Page: page(() => import('../features/green/plus/GreenPages'), 'TeamPage')},
  {path: '/verify', Page: page(() => import('../features/verify/VerifyPage'), 'Verify')},
  {path: '/start-business', Page: page(() => import('../features/ecosystem/StartBusinessPage'), 'StartBusiness')},
  {path: '/status', Page: page(() => import('../features/ecosystem/StatusPage'), 'Status')},
  {path: '/grievance', Page: page(() => import('../features/grievance/GrievancePage'), 'Grievance')},
  {path: '/verify/:code', Page: page(() => import('../features/verify/VerifyPage'), 'Verify')},
  {path: '/support', layout: 'app', Page: page(() => import('../features/support/SupportPage'), 'Support')},
  {path: '/support/:id', layout: 'app', Page: page(() => import('../features/support/TicketPage'), 'Ticket')},

  // Staff
  {
    path: '/admin/invoices/print',
    layout: 'app',
    Page: page(() => import('../features/admin/InvoicePrint'), 'InvoicePrint'),
  },
  {
    path: '/admin/shipments/print',
    layout: 'app',
    Page: page(() => import('../features/admin/ShipmentPrint'), 'ShipmentPrint'),
  },
  {
    path: '/admin/shipments/:id/print',
    layout: 'app',
    Page: page(() => import('../features/admin/ShipmentPrint'), 'ShipmentPrint'),
  },
  {path: '/admin', layout: 'app', Page: page(() => import('../features/admin/AdminPage'), 'Admin')},
  {path: '/admin/:section', layout: 'app', Page: page(() => import('../features/admin/AdminPage'), 'Admin')},
  {path: '/admin/:section/:id', layout: 'app', Page: page(() => import('../features/admin/AdminPage'), 'Admin')},
  {path: '/staff', Page: page(() => import('../features/admin/StaffRedirect'), 'Staff')},

  // Bharat ID for Business: its page, and the business dashboard (apart from a person's Bharat ID dashboard)
  // Where an enrolment centre's QR leads
  {path: '/bharat-id/start', layout: 'auth', Page: page(() => import('../features/identity/StartPage'), 'Start')},
  {path: '/bharat-id/business', Page: page(() => import('../features/business/BusinessPage'), 'BharatIdBusiness')},
  // The check page a business sends a holder to: Pirento's own, so the business never sees a PIN or a code
  {
    path: '/bharat-id/authorize/:id',
    layout: 'auth',
    Page: page(() => import('../features/business/AuthorizePage'), 'Authorize'),
  },
  {
    path: '/bharat-id/business/dashboard',
    layout: 'app',
    Page: page(() => import('../features/business/BusinessDashboard'), 'BusinessDashboard'),
  },
  {
    path: '/bharat-id/business/dashboard/:section',
    layout: 'app',
    Page: page(() => import('../features/business/BusinessDashboard'), 'BusinessDashboard'),
  },

  // Pirento Capital for Business: its public page with the request form, and the console where a business goes live
  // and gives udhar (apart from a person's Capital)
  {
    path: '/capital/business',
    Page: page(() => import('../features/capital/business/RequestPage'), 'CapitalBusinessRequest'),
  },
  // Where a shop's QR leads: the customer joins the shop themselves
  {path: '/capital/join/:code', Page: page(() => import('../features/capital/business/JoinPage'), 'CapitalJoin')},
  {
    path: '/capital/business/request',
    Page: page(() => import('../features/capital/business/RequestPage'), 'CapitalBusinessForm'),
  },
  {
    path: '/capital/business/dashboard',
    layout: 'app',
    Page: page(() => import('../features/capital/business/CapitalBusiness'), 'CapitalBusiness'),
  },
  {
    path: '/capital/business/dashboard/:section',
    layout: 'app',
    Page: page(() => import('../features/capital/business/CapitalBusiness'), 'CapitalBusiness'),
  },

  // The ten product sites: home at /<slug>, app at /<slug>/dashboard, legal pages at /<slug>/terms and so on
  // Pirento Vault's two doors without a sign-in: the check-in reminder's link, and a nominee's release.
  {path: '/vault/alive', Page: page(() => import('../features/vault/AlivePage'), 'Alive')},
  {path: '/vault/vouch', Page: page(() => import('../features/vault/AlivePage'), 'Vouch')},
  {path: '/vault/release/:token', Page: page(() => import('../features/vault/ReleasePage'), 'Release')},
  {path: '/:slug', Page: page(() => import('../features/products/ProductHomePage'), 'ProductHome')},
  {
    path: '/:slug/dashboard',
    layout: 'app',
    Page: page(() => import('../features/products/ProductDashboardPage'), 'ProductDashboard'),
  },
  {
    path: '/:slug/dashboard/orders/:id',
    layout: 'app',
    Page: page(() => import('../features/orders/OrderDetail'), 'OrderDetail'),
  },
  {
    path: '/:slug/dashboard/receipts/:id',
    layout: 'app',
    Page: page(() => import('../features/orders/ReceiptPage'), 'Receipt'),
  },
  {
    path: '/green/dashboard/certificates/:id',
    layout: 'app',
    Page: page(() => import('../features/green/CertificatePage'), 'Certificate'),
  },
  {
    path: '/:slug/dashboard/:section',
    layout: 'app',
    Page: page(() => import('../features/products/ProductDashboardPage'), 'ProductDashboard'),
  },
  // Each product's own legal pages, in its colours
  {path: '/:slug/terms', Page: page(() => import('../features/ecosystem/LegalPage'), 'Terms')},
  {path: '/:slug/privacy', Page: page(() => import('../features/ecosystem/LegalPage'), 'Privacy')},
  {path: '/:slug/refunds', Page: page(() => import('../features/ecosystem/LegalPage'), 'Refunds')},

  {path: '*', element: <NotFound />},
];
