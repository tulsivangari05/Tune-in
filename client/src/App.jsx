import { Routes, Route } from 'react-router-dom';
import Home from './components/Home';
import Room from './components/Room';
import './App.css';

export default function App() {
  return (
    <div className="app">
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/room/:roomId" element={<Room />} />
      </Routes>
    </div>
  );
}
