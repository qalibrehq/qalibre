// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Passport} from "../src/Passport.sol";
import {Trips, IPassport} from "../src/Trips.sol";

interface Vm {
    function prank(address) external;
    function expectRevert(bytes4) external;
}

/// A builder's free mint: one badge per address.
contract FreeMint {
    mapping(address => uint256) public badges;
    function mint(address to) external {
        badges[to] += 1;
    }
}

/// A builder's contract that misbehaves: it reverts, and it tries to burn all gas.
contract Rude {
    function boom(address) external pure {
        revert("no");
    }
    function hog(address) external pure {
        while (true) {}
    }
}

contract TripsTest {
    Vm constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
    Passport p;
    Trips t;
    FreeMint fm;
    Rude rude;
    address qali = address(0xA11CE);
    address other = address(0xB0B);
    address place = address(0x9001);

    function setUp() public {
        p = new Passport("");
        t = new Trips(IPassport(address(p)), address(this), "https://qalibre.app/souvenir/{id}.json");
        fm = new FreeMint();
        rude = new Rude();
    }

    function stamped() internal {
        vm.prank(qali);
        p.stamp(place);
    }

    function testSouvenirAndBuilderMint() public {
        t.setPlace(place, true, address(fm), FreeMint.mint.selector);
        stamped();
        vm.prank(qali);
        require(t.bring(place), "action ran");
        require(t.balanceOf(qali, uint256(uint160(place))) == 1, "souvenir");
        require(fm.badges(qali) == 1, "builder minted to the Qali");
    }

    function testNeedsAStampFirst() public {
        t.setPlace(place, true, address(0), bytes4(0));
        vm.prank(qali);
        vm.expectRevert(Trips.NotStamped.selector);
        t.bring(place);
    }

    function testOncePerPlace() public {
        t.setPlace(place, true, address(0), bytes4(0));
        stamped();
        vm.prank(qali);
        t.bring(place);
        vm.prank(qali);
        vm.expectRevert(Trips.AlreadyBrought.selector);
        t.bring(place);
    }

    function testUnclaimedPlaceGivesNothing() public {
        stamped();
        vm.prank(qali);
        require(!t.bring(place), "no action");
        require(t.balanceOf(qali, uint256(uint160(place))) == 0, "no souvenir");
    }

    function testRudeBuilderCannotBreakTheVisit() public {
        t.setPlace(place, true, address(rude), Rude.boom.selector);
        stamped();
        vm.prank(qali);
        require(!t.bring(place), "action failed quietly");
        require(t.balanceOf(qali, uint256(uint160(place))) == 1, "souvenir still given");
        address place2 = address(0x9002);
        t.setPlace(place2, true, address(rude), Rude.hog.selector);
        vm.prank(qali);
        p.stamp(place2);
        vm.prank(qali);
        require(!t.bring(place2), "gas hog capped");
    }

    function testOnlyOwnerRegisters() public {
        vm.prank(other);
        vm.expectRevert(Trips.NotOwner.selector);
        t.setPlace(place, true, address(0), bytes4(0));
    }

    function testSouvenirsTrade() public {
        t.setPlace(place, true, address(0), bytes4(0));
        stamped();
        vm.prank(qali);
        t.bring(place);
        vm.prank(qali);
        t.safeTransferFrom(qali, other, uint256(uint160(place)), 1, "");
        require(t.balanceOf(other, uint256(uint160(place))) == 1, "traded");
        vm.prank(other);
        vm.expectRevert(Trips.NotAuthorized.selector);
        t.safeTransferFrom(qali, other, uint256(uint160(place)), 1, "");
    }
}
