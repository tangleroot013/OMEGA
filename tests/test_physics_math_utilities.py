import math

import pytest

from packages.ez_antigravity.constants import G_CONST
from packages.ez_antigravity.physics_math_utilities_module import (
    compute_escape_velocity,
    compute_gravitational_force,
    compute_orbital_velocity,
)
from scripts.agents.omega_telemetry_audit import scan_directory


def test_gravitational_force_earth_moon() -> None:
    force = compute_gravitational_force(5.972e24, 7.342e22, 3.844e8, softening=0.0)
    expected = G_CONST * 5.972e24 * 7.342e22 / (3.844e8**2)
    assert math.isclose(force, expected, rel_tol=1e-12)


def test_gravitational_force_with_softening_reduces_magnitude() -> None:
    f_raw = compute_gravitational_force(1e20, 1e20, 1e6, softening=0.0)
    f_soft = compute_gravitational_force(1e20, 1e20, 1e6, softening=5e5)
    assert 0.0 < f_soft < f_raw


def test_gravitational_force_invalid_inputs_raise() -> None:
    with pytest.raises(ValueError):
        compute_gravitational_force(1e20, 1e20, -10.0)
    with pytest.raises(ValueError):
        compute_gravitational_force(1e20, 1e20, 10.0, softening=-1.0)


def test_orbital_and_escape_velocity_relation() -> None:
    mass = 1.989e30
    radius = 1.496e11
    v_orb = compute_orbital_velocity(mass, radius)
    v_esc = compute_escape_velocity(mass, radius)
    assert math.isclose(v_esc, v_orb * math.sqrt(2.0), rel_tol=1e-12)


def test_non_positive_radius_or_mass_returns_zero() -> None:
    assert compute_orbital_velocity(1e24, 0.0) == 0.0
    assert compute_orbital_velocity(1e24, -5.0) == 0.0
    assert compute_orbital_velocity(0.0, 1e7) == 0.0
    assert compute_escape_velocity(1e24, 0.0) == 0.0
    assert compute_escape_velocity(1e24, -5.0) == 0.0
    assert compute_escape_velocity(-1e24, 1e7) == 0.0


def test_telemetry_audit_clean_workspace(tmp_path) -> None:
    clean_file = tmp_path / "sample.py"
    clean_file.write_text("def add(a: int, b: int) -> int:\n    return a + b\n", encoding="utf-8")
    assert scan_directory(tmp_path) == []
