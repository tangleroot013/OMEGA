"""Smoke test for OMEGA physics helpers."""

from packages.ez_antigravity.physics_math_utilities_module import (
    compute_escape_velocity,
    compute_gravitational_force,
    compute_orbital_velocity,
)


def test_first_live_smoke() -> None:
    force = compute_gravitational_force(5.972e24, 7.342e22, 3.844e8, softening=0.0)
    v_orb = compute_orbital_velocity(1.989e30, 1.496e11)
    v_esc = compute_escape_velocity(1.989e30, 1.496e11)
    assert force > 0.0
    assert v_orb > 0.0
    assert v_esc > v_orb
