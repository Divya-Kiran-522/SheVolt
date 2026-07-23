import React, { useEffect, useRef } from 'react';
import { View, StyleSheet } from 'react-native';
import MockMap from './MockMap';

type Coord = { lat: number; lng: number };

type Props = {
	variant?: 'light' | 'dark';
	pickup?: Coord;
	drop?: Coord;
	currentLocation?: Coord;
	showRoute?: boolean;
};

function loadScript(src: string, id: string) {
	return new Promise<void>((resolve, reject) => {
		if (document.getElementById(id)) return resolve();
		const s = document.createElement('script');
		s.src = src;
		s.id = id;
		s.async = true;
		s.defer = true;
		s.onload = () => resolve();
		s.onerror = () => reject(new Error('Failed to load script'));
		document.head.appendChild(s);
	});
}

export default function RealMapWeb({ pickup, drop, currentLocation, variant, showRoute }: Props) {
	const mapEl = useRef<HTMLDivElement | null>(null);
	const mapRef = useRef<any>(null);
	const markersRef = useRef<any[]>([]);
	const polyRef = useRef<any>(null);

	const focus = pickup || currentLocation;

	// If no coords at all, show the mock image map so UI stays pretty
	if (!pickup && !drop && !currentLocation) return <MockMap variant={variant} showRoute={showRoute} />;

	useEffect(() => {
		const key = (process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY as string) || (window as any).__EXPO_PUBLIC_GOOGLE_MAPS_API_KEY;
		if (!key) return;
		const src = `https://maps.googleapis.com/maps/api/js?key=${key}&libraries=places&v=weekly`;
		let mounted = true;

		loadScript(src, 'google-maps-js')
			.then(() => {
				if (!mounted) return;
				const g = (window as any).google;
				if (!g) return;
				const center = { lat: focus?.lat ?? 28.6139, lng: focus?.lng ?? 77.209 };
				if (!mapRef.current && mapEl.current) {
					mapRef.current = new g.maps.Map(mapEl.current, {
						center,
						zoom: 13,
						disableDefaultUI: true,
					});
				}
				updateMarkersAndRoute();
			})
			.catch(() => {
				// leave the mock map if script fails
			});

		function clearMarkers() {
			markersRef.current.forEach(m => m.setMap(null));
			markersRef.current = [];
		}

		function updateMarkersAndRoute() {
			const g = (window as any).google;
			if (!g || !mapRef.current) return;
			clearMarkers();
			if (pickup) {
				const m = new g.maps.Marker({ position: { lat: pickup.lat, lng: pickup.lng }, map: mapRef.current, title: 'Pickup' });
				markersRef.current.push(m);
			}
			if (drop) {
				const m = new g.maps.Marker({ position: { lat: drop.lat, lng: drop.lng }, map: mapRef.current, title: 'Drop' });
				markersRef.current.push(m);
			}
			if (pickup && drop && showRoute) {
				if (polyRef.current) {
					polyRef.current.setMap(null);
				}
				polyRef.current = new g.maps.Polyline({
					path: [{ lat: pickup.lat, lng: pickup.lng }, { lat: drop.lat, lng: drop.lng }],
					strokeColor: '#900030',
					strokeWeight: 4,
					map: mapRef.current,
				});
			}

			// adjust bounds to fit markers
			const bounds = new g.maps.LatLngBounds();
			if (pickup) bounds.extend(new g.maps.LatLng(pickup.lat, pickup.lng));
			if (drop) bounds.extend(new g.maps.LatLng(drop.lat, drop.lng));
			if (currentLocation) bounds.extend(new g.maps.LatLng(currentLocation.lat, currentLocation.lng));
			if (!bounds.isEmpty()) {
				mapRef.current.fitBounds(bounds, 80);
			}
		}

		return () => {
			mounted = false;
			if (polyRef.current) polyRef.current.setMap(null);
			markersRef.current.forEach(m => m.setMap(null));
			markersRef.current = [];
			if (mapRef.current) mapRef.current = null;
		};
	}, [pickup?.lat, pickup?.lng, drop?.lat, drop?.lng, currentLocation?.lat, currentLocation?.lng, showRoute]);

	return (
		<View style={styles.container}>
			<div ref={mapEl} style={{ width: '100%', height: '100%' }} />
		</View>
	);
}

const styles = StyleSheet.create({ container: { flex: 1, backgroundColor: '#e6e2d9', overflow: 'hidden' } });
