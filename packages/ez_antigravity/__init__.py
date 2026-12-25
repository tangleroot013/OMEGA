"""ez_antigravity package namespace for N-body physics utilities."""

from .constants import DEFAULT_SOFTENING, G_CONST
from .physics_math_utilities_module import (
    compute_escape_velocity,
    compute_gravitational_force,
    compute_orbital_velocity,
)

__all__ = [
    "DEFAULT_SOFTENING",
    "G_CONST",
    "compute_escape_velocity",
    "compute_gravitational_force",
    "compute_orbital_velocity",
]
