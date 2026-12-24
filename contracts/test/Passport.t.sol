// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Passport} from "../src/Passport.sol";

interface Vm {
    function prank(address) external;
    function expectRevert(bytes4) external;
    function warp(uint256) external;
}

contract PassportTest {
    Vm constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
    Passport p;
    address a = address(0xA11CE);
    address b = address(0xB0B);
    address place = address(0x9001);

    function setUp() public {
        p = new Passport("https://qalibre.app/stamp/{id}.json");
        vm.warp(1_000_000);
    }

    function testFirstVisitorIsNumberOne() public {
        vm.prank(a);
        require(p.stamp(place) == 1, "first");
        vm.prank(b);
        require(p.stamp(place) == 2, "second");
        (uint64 at, uint64 n) = p.stampOf(a, place);
        require(at == 1_000_000 && n == 1, "stamp");
        require(p.visitors(place) == 2 && p.stamps(a) == 1, "counts");
        require(p.balanceOf(a, uint256(uint160(place))) == 1 && p.balanceOf(a, 7) == 0, "balance");
    }

    function testOneStampPerPlace() public {
        vm.prank(a);
        p.stamp(place);
        vm.prank(a);
        vm.expectRevert(Passport.AlreadyStamped.selector);
        p.stamp(place);
    }

    function testNoZeroPlace() public {
        vm.expectRevert(Passport.NoPlace.selector);
        p.stamp(address(0));
    }

    function testStampsCannotMove() public {
        vm.prank(a);
        p.stamp(place);
        vm.prank(a);
        vm.expectRevert(Passport.Soulbound.selector);
        p.safeTransferFrom(a, b, uint256(uint160(place)), 1, "");
    }
}
