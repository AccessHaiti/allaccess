# HTV Group Analytics Dashboard

## Overview

This is a web-based analytics dashboard for the HTV Group, specifically designed to display business intelligence and metrics for multiple entities (Alèz, Hainet, and Tele Haiti). The application provides comprehensive analytics including transaction data, revenue tracking, geographical insights, and trend analysis. It's built as a full-stack application with a React frontend and Express.js backend, designed to handle large datasets and provide real-time analytics visualization.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
The frontend is built using modern React with TypeScript, following a component-based architecture. The application uses Vite as the build tool and development server, providing fast hot module replacement and optimized builds. The UI is constructed using shadcn/ui components built on top of Radix UI primitives, providing accessible and customizable interface elements. Styling is handled through Tailwind CSS with a comprehensive design system including custom color schemes, typography, and spacing variables.

The frontend follows a page-component structure where the main dashboard page orchestrates multiple specialized components for different analytics views (KPI grids, charts, tables, etc.). State management is handled through React Query (TanStack Query) for server state and React's built-in state management for local UI state. The routing is implemented using Wouter, a lightweight client-side router.

### Backend Architecture
The backend is built with Express.js following a RESTful API design pattern. The server architecture separates concerns into distinct layers: routes for handling HTTP requests, storage abstractions for data access, and middleware for cross-cutting concerns like logging and error handling. The API is organized around analytics endpoints that serve different types of data (complete metrics, trends, geographical data) for different entities.

Currently, the storage layer is implemented with an in-memory storage adapter for development purposes, but the interface is designed to be swappable with a real database implementation. The backend includes comprehensive request/response logging and error handling middleware.

### Data Visualization
The application uses Recharts for creating interactive data visualizations including line charts for trends, bar charts for geographical data, and various chart types for different analytics views. Charts are responsive and include tooltips, legends, and interactive features for better user experience.

### Development and Build System
The project uses a monorepo structure with shared types and schemas between frontend and backend. TypeScript is used throughout for type safety, with path aliases configured for clean imports. The build system supports both development and production modes, with Vite handling frontend builds and esbuild for backend compilation.

### Component Architecture
The UI components are organized in a hierarchical structure with reusable base components from shadcn/ui, specialized dashboard components for analytics views, and page-level components that compose the overall user experience. Components are designed to be responsive and accessible, with proper loading states, error handling, and user feedback mechanisms.

## External Dependencies

### UI and Styling
- **Radix UI**: Provides unstyled, accessible UI primitives for complex components like dialogs, dropdowns, and form controls
- **Tailwind CSS**: Utility-first CSS framework for styling with custom design system variables
- **shadcn/ui**: Pre-built component library based on Radix UI primitives with Tailwind styling
- **Lucide React**: Icon library providing consistent iconography throughout the application

### Data Visualization
- **Recharts**: React charting library built on D3.js for creating responsive and interactive data visualizations
- **date-fns**: Date utility library for formatting and manipulating dates in charts and displays

### State Management and Data Fetching
- **TanStack React Query**: Powerful data synchronization library for React applications, handling server state, caching, and background updates
- **React Hook Form**: Form library for building and validating forms with minimal re-renders

### Database and Storage
- **Drizzle ORM**: Type-safe ORM configured for PostgreSQL, with migrations support
- **Neon Database**: Serverless PostgreSQL database service integration
- **Google BigQuery**: Analytics database for storing and querying large datasets (referenced in attached documentation)

### Development Tools
- **Vite**: Fast build tool and development server with React plugin support
- **TypeScript**: Type system providing compile-time type checking and improved developer experience
- **ESBuild**: Fast JavaScript bundler used for backend builds
- **Replit**: Development platform integration with runtime error handling and cartographer plugins

### Routing and Navigation
- **Wouter**: Lightweight client-side routing library for React applications

### Session Management
- **connect-pg-simple**: PostgreSQL session store for Express sessions (configured but not actively used in current implementation)

The application is designed to be scalable and maintainable, with clear separation of concerns, type safety, and modern development practices throughout the stack.