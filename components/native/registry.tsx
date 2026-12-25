import type { ComponentType } from "react";

import type { Route, SiteConfig } from "../../lib/site-config";

import type { PageContent } from "../../lib/content";

import HomePage from "./HomePage";
import AiMockInterviewPage from "./AiMockInterviewPage";
import BehavioralInterviewQuestionsPage from "./BehavioralInterviewQuestionsPage";
import ContactPage from "./ContactPage";
import CookiesPage from "./CookiesPage";
import InterviewQuestionsGeneratorPage from "./InterviewQuestionsGeneratorPage";
import LinkedinProfileGeneratorPage from "./LinkedinProfileGeneratorPage";
import PricingPage from "./PricingPage";
import PrivacyPage from "./PrivacyPage";
import RefundPage from "./RefundPage";
import SalaryNegotiationToolPage from "./SalaryNegotiationToolPage";
import StarAnswerGeneratorPage from "./StarAnswerGeneratorPage";
import TermsPage from "./TermsPage";

// AUTO-COMPOSED by the per-route native authoring pass — entries are
// merged per route from each accepted patch; hand edits are overwritten.
// An unregistered route renders the deterministic composition.

export type NativeRouteProps = {
  route: Route;
  content: PageContent;
  config: SiteConfig;
};

export const nativeRoutes: Record<string, ComponentType<NativeRouteProps>> = {
  "/": HomePage,
  "/ai-mock-interview/": AiMockInterviewPage,
  "/behavioral-interview-questions/": BehavioralInterviewQuestionsPage,
  "/contact/": ContactPage,
  "/cookies/": CookiesPage,
  "/interview-questions-generator/": InterviewQuestionsGeneratorPage,
  "/linkedin-profile-generator/": LinkedinProfileGeneratorPage,
  "/pricing/": PricingPage,
  "/privacy/": PrivacyPage,
  "/refund/": RefundPage,
  "/salary-negotiation-tool/": SalaryNegotiationToolPage,
  "/star-answer-generator/": StarAnswerGeneratorPage,
  "/terms/": TermsPage,
};

