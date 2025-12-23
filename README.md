# Interactive Event Seating Map

A high-performance React + TypeScript application for interactive event seating selection.

## Architecture Decisions

### Component Structure
- **Monolithic Component**: Given the 3-hour timeframe and tight coupling between map state, I opted for a single component with clear separation of concerns through hooks and memoization.
- **Performance**: Used `useMemo` for expensive computations (flattening seats, calculating subtotal) and `useCallback` for event handlers to prevent unnecessary re-renders.

### State Management
- **Local State**: React's `useState` is sufficient for this scope. For larger apps, I'd consider Zustand or Jotai.
- **Persistence**: `localStorage` for seat selections with error handling.

### Rendering Approach
- **SVG over Canvas**: SVG provides better accessibility (focusable elements, ARIA labels) and easier DOM manipulation. For 15k+ seats, Canvas with quadtree spatial indexing would be more performant.
- **Virtualization**: Current implementation renders all seats. For production with 50k+ seats, I'd implement viewport culling.

### Accessibility
- ARIA labels on all interactive elements
- Keyboard navigation (Tab, Enter, Space)
- Focus indicators
- Semantic HTML structure

## Features Implemented

✅ Core Requirements
- Load and render venue data
- Smooth 60fps interaction (tested with 600 seats)
- Mouse and keyboard seat selection
- Seat details display
- Up to 8 seat selection limit
- localStorage persistence
- ARIA labels and keyboard navigation
- Responsive desktop/mobile layout

✅ Stretch Goals
- Dark mode toggle (WCAG AA compliant)
- Price tier heat map
- Pan and zoom controls
- Clean, polished UI

## Known Limitations

- No WebSocket implementation (would add real-time updates)
- No "Find adjacent seats" algorithm
- Touch gestures for mobile pinch-zoom not implemented
- No E2E tests (would use Playwright)
- Performance not tested with 15k+ seats (would need Canvas renderer)

## Running the Project
```bash
# Install dependencies
pnpm install

# Start dev server
pnpm dev

# Build for production
pnpm build

# Preview production build
pnpm preview
```

## Testing

Unit tests not included due to time constraint. Would test:
- Seat selection logic
- LocalStorage persistence
- Keyboard navigation
- Price calculation

## Future Improvements

1. **Performance**: Implement Canvas rendering with spatial indexing for 15k+ seats
2. **State Management**: Migrate to Zustand for better DevTools and testing
3. **Testing**: Add Vitest unit tests and Playwright E2E tests
4. **Features**: WebSocket integration, find-adjacent-seats algorithm
5. **Accessibility**: Screen reader announcements for seat selection

## Tech Stack

- React 18 + TypeScript (strict mode)
- Vite
- Tailwind CSS
- Lucide React (icons)